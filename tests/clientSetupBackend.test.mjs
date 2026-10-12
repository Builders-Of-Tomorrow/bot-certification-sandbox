// Offline onboarding regression tests. Hosted Base44 RLS must still be verified
// with a real Test-mode, non-admin session before any paying-client launch.
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { createRequire } from "node:module";
import path from "node:path";
import vm from "node:vm";
const require = createRequire(import.meta.url);
const ts = require("typescript");
const root = process.cwd();

const CLIENT = { id: "client-a", email: "client-a@example.test", role: "user" };
const OTHER = { id: "client-b", email: "client-b@example.test", role: "user" };
const CLOSER = { id: "closer-a", email: "closer-a@example.test", role: "sales_closer" };
const CORE = ["executive", "dashboard", "business_twin"];
const input = {
  business_name: "Certification Shop", enabled_modules: CORE,
  vertical_pack: "automotive", primary_bottleneck: "admin",
  primary_goal: "save_time", idempotency_key: "cert-idem-1",
};
const clone = (v) => structuredClone(v);

function store(options = {}) {
  let seq = 0;
  return { options, rows: {
    ClientConfiguration: [], BusinessProfile: [], TrustProfile: [],
    Mission: [], AuditLog: [],
  }, writes: [], get count() { return Object.values(this.rows).reduce((n, rows) => n + rows.length, 0); },
  next(name) { seq += 1; return name + "-" + seq; },
  date() { return new Date(1800000000000 + seq * 1000).toISOString(); },
  };
}

function createMock(db, actor) {
  const canRead = (entity, row) => !actor ? false : actor.role === "admin"
    || (db.options.leakyReads === true)
    || (entity === "ClientConfiguration"
      ? row.owner_user_id === actor.id
      : entity === "TrustProfile"
        ? row.owner_user_id === actor.id || row.created_by_id === actor.id
        : row.created_by_id === actor.id);
  function entities(service) {
    return new Proxy({}, { get(_unused, name) {
      const rows = db.rows[name] ||= [];
      const visible = (row) => service || canRead(name, row);
      const match = (row, query) => Object.entries(query || {}).every(([k,v]) => row[k] === v);
      return {
        get: async (id) => {
          const row = rows.find((r) => r.id === id && visible(r));
          if (!row) throw Object.assign(new Error("Record not found"), { status: 404 });
          return clone(row);
        },
        filter: async (query, sort = "created_date", limit = 100) => {
          const records = rows.filter((r) => visible(r) && match(r, query));
          records.sort((a,b) => String(a.created_date).localeCompare(String(b.created_date)) * (sort.startsWith("-") ? -1 : 1));
          return clone(records.slice(0,limit));
        },
        create: async (fields) => {
          if (name === "ClientConfiguration" && !service && actor?.role !== "admin") throw new Error("server-mediated configuration writes required");
          if (!actor) throw Object.assign(new Error("Unauthorized"), { status: 401 });
          if (name === "Mission" && db.options.failMissionOnce) {
            db.options.failMissionOnce = false;
            throw Object.assign(new Error("Simulated interruption"), { status: 503 });
          }
          if (!service && ["AuditLog", "TrustProfile", "Mission"].includes(name)) {
            throw Object.assign(new Error("admin-only create"), { status: 403 });
          }
          if (!service && name === "ClientConfiguration" && fields.owner_user_id !== actor.id && actor.role !== "admin") {
            throw Object.assign(new Error("wrong owner"), { status: 403 });
          }
          const row = { ...clone(fields), id: db.next(name), created_by_id: actor.id, created_date: db.date() };
          rows.push(row);
          db.writes.push({ op: "create", name, id: row.id, actor: actor.id, service });
          return clone(row);
        },
        update: async (id, fields) => {
          if (name === "ClientConfiguration" && !service && actor?.role !== "admin") throw new Error("server-mediated configuration writes required");
          const row = rows.find((r) => r.id === id && visible(r));
          if (!row) throw Object.assign(new Error("not found or denied"), { status: 404 });
          Object.assign(row, clone(fields));
          db.writes.push({ op: "update", name, id, actor: actor.id, service });
          return clone(row);
        },
        delete: async (id) => {
          const i = rows.findIndex((r) => r.id === id && visible(r));
          if (i < 0) throw Object.assign(new Error("not found"), { status: 404 });
          rows.splice(i,1);
          db.writes.push({ op: "delete", name, id, actor: actor.id, service });
        },
        bulkCreate: async (items) => Promise.all(items.map((item) => entities(service)[name].create(item))),
      };
    }});
  }
  return { auth: { me: async () => actor }, entities: entities(false), asServiceRole: { entities: entities(true) } };
}

function load(file, client, cache = new Map(), { simulateCalendarOutsideQuarantine = false } = {}) {
  const full = path.join(root, file);
  if (cache.has(full)) return cache.get(full);
  const module = { exports: {} };
  cache.set(full, module.exports);
  let source = readFileSync(full, "utf8");
  // Offline VM only: preserve role-denial coverage beneath the clone quarantine.
  // Never write this simulated variant to the app or contact a real connector.
  if (simulateCalendarOutsideQuarantine && file === "base44/functions/getUpcomingFollowUpCalls/entry.ts") {
    assert.match(source, /const QUARANTINE_EXTERNAL_SERVICES = true;/);
    source = source.replace("const QUARANTINE_EXTERNAL_SERVICES = true;", "const QUARANTINE_EXTERNAL_SERVICES = false;");
  }
  const compiled = ts.transpileModule(source, { compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 } }).outputText;
  const requireLocal = (spec) => spec.startsWith("npm:@base44/sdk")
    ? { createClientFromRequest: () => client }
    : load(path.relative(root, path.resolve(path.dirname(full), spec)), client, cache);
  vm.runInNewContext(compiled, {
    module, exports: module.exports, require: requireLocal,
    Response, Request, console: { error() {} },
    TextEncoder, Date, fetch: async () => { throw new Error("Network disabled"); },
  }, { filename: full });
  cache.set(full, module.exports);
  return module.exports;
}

async function call(db, functionName, payload, actor = CLIENT) {
  const client = createMock(db, actor);
  const handler = load("base44/functions/" + functionName + "/entry.ts", client, new Map(), db.options).default;
  const response = await handler({ json: async () => payload });
  return { status: response.status, data: await response.json() };
}

test("reopening completed setup with a new retry key cannot duplicate the same business", async () => {
  const db = store();
  const first = await call(db, "saveClientConfiguration", input);
  const twin = await call(db, "setupBusinessTwin", {
    client_configuration_id: first.data.configuration.id,
    business_name: input.business_name,
  });
  assert.equal(twin.status, 200);
  const before = clone(db.rows);
  const repeat = await call(db, "saveClientConfiguration", { ...input, idempotency_key: "fresh-browser-key" });
  assert.equal(repeat.status, 409);
  assert.equal(repeat.data.code, "BUSINESS_ALREADY_EXISTS");
  assert.deepEqual(db.rows, before);
});

test("same business name for a different owner remains isolated", async () => {
  const db = store();
  const first = await call(db, "saveClientConfiguration", input);
  const other = await call(db, "saveClientConfiguration", input, OTHER);
  assert.equal(other.status, 200);
  assert.notEqual(other.data.configuration.id, first.data.configuration.id);
  assert.equal(other.data.configuration.owner_user_id, OTHER.id);
});

test("actual quarantine blocks every calendar caller before SDK or connector access", async () => {
  for (const actor of [CLIENT, OTHER, CLOSER, { ...CLIENT, role: "admin" }, null]) {
    let sdkAccesses = 0;
    const forbiddenSdk = new Proxy({}, { get() { sdkAccesses++; throw new Error("SDK access forbidden in quarantine"); } });
    const handler = load("base44/functions/getUpcomingFollowUpCalls/entry.ts", forbiddenSdk).default;
    const response = await handler({ json: async () => ({ user: actor, quarantine: false }) });
    assert.equal(response.status, 423);
    assert.equal((await response.json()).code, "SANDBOX_EXTERNAL_SERVICE_BLOCKED");
    assert.equal(sdkAccesses, 0);
  }
});

test("offline non-quarantine simulation denies non-admin calendar access", async () => {
  for (const actor of [CLIENT, OTHER, CLOSER, { ...CLIENT, role: "business_owner" }]) {
    const result = await call(store({ simulateCalendarOutsideQuarantine: true }), "getUpcomingFollowUpCalls", {}, actor);
    assert.equal(result.status, 403);
  }
  const anonymous = await call(store({ simulateCalendarOutsideQuarantine: true }), "getUpcomingFollowUpCalls", {}, null);
  assert.equal(anonymous.status, 401);
});

test("closer and unauthenticated caller cannot save configs or create a Business Twin", async () => {
  const db = store();
  for (const name of ["saveClientConfiguration", "setupBusinessTwin"]) {
    const closer = await call(db, name, input, CLOSER);
    assert.equal(closer.status, 403, JSON.stringify(closer.data));
    const unauthenticated = await call(db, name, input, null);
    assert.equal(unauthenticated.status, 401);
  }
  assert.equal(db.count, 0);
});

test("invalid dependency graph cannot persist a client config", async () => {
  const db = store();
  const r = await call(db, "saveClientConfiguration", { ...input, enabled_modules: [...CORE, "missions"] });
  assert.equal(r.status, 400);
  assert.equal(db.rows.ClientConfiguration.length, 0);
});

test("simultaneous configuration and Twin requests converge to one foundation in the mock store", async () => {
  const db = store();
  const configs = await Promise.all([
    call(db, "saveClientConfiguration", input),
    call(db, "saveClientConfiguration", input),
  ]);
  for (const result of configs) assert.equal(result.status, 200, JSON.stringify(result.data));
  assert.equal(db.rows.ClientConfiguration.length, 1);
  assert.equal(configs[0].data.configuration.id, configs[1].data.configuration.id);
  const body = {
    client_configuration_id: configs[0].data.configuration.id,
    business_name: input.business_name,
  };
  const twins = await Promise.all([
    call(db, "setupBusinessTwin", body),
    call(db, "setupBusinessTwin", body),
  ]);
  for (const result of twins) assert.equal(result.status, 200, JSON.stringify(result.data));
  assert.equal(twins[0].data.profile.id, twins[1].data.profile.id);
  assert.equal(db.rows.BusinessProfile.length, 1);
  assert.equal(db.rows.TrustProfile.length, 10);
  assert.equal(new Set(db.rows.TrustProfile.map((row) => row.capability)).size, 10);
  assert.equal(db.rows.Mission.length, 1);
  assert.equal(db.rows.ClientConfiguration[0].business_profile_id, db.rows.BusinessProfile[0].id);
  assert.equal(db.rows.BusinessProfile[0].client_configuration_id, db.rows.ClientConfiguration[0].id);
});

test("configuration save uses a stable key to avoid duplicates and retains a linked profile on retry", async () => {
  const db = store();
  const first = await call(db, "saveClientConfiguration", input);
  assert.equal(first.status, 200, JSON.stringify(first.data));
  const next = await call(db, "saveClientConfiguration", input);
  assert.equal(next.status, 200);
  assert.equal(first.data.configuration.id, next.data.configuration.id);
  assert.equal(db.rows.ClientConfiguration.length, 1);
  db.rows.BusinessProfile.push({ id: "profile-one", created_by_id: CLIENT.id, client_configuration_id: first.data.configuration.id });
  db.rows.ClientConfiguration[0].business_profile_id = "profile-one";
  const retried = await call(db, "saveClientConfiguration", input);
  assert.equal(retried.data.configuration.business_profile_id, "profile-one");
});

test("full setup creates one linked Business Twin, one mission and 10 trust profiles; retries reuse them", async () => {
  const db = store();
  const config = await call(db, "saveClientConfiguration", input);
  assert.equal(config.status, 200);
  const body = { client_configuration_id: config.data.configuration.id, business_name: input.business_name };
  const first = await call(db, "setupBusinessTwin", body);
  assert.equal(first.status, 200, JSON.stringify(first.data));
  assert.equal(first.data.reused, false);
  assert.equal(db.rows.BusinessProfile.length, 1);
  assert.equal(db.rows.TrustProfile.length, 10);
  assert.equal(db.rows.Mission.length, 1);
  assert.equal(db.rows.ClientConfiguration[0].business_profile_id, db.rows.BusinessProfile[0].id);
  const again = await call(db, "setupBusinessTwin", body);
  assert.equal(again.status, 200, JSON.stringify(again.data));
  assert.equal(again.data.reused, true);
  assert.equal(db.rows.BusinessProfile.length, 1);
  assert.equal(db.rows.TrustProfile.length, 10);
  assert.equal(db.rows.Mission.length, 1);
  assert.equal(db.rows.AuditLog.length, 1);
});

test("setup retries recover after a mid-flight mission failure without creating duplicate core records", async () => {
  const db = store({ failMissionOnce: true });
  const config = await call(db, "saveClientConfiguration", input);
  const body = { client_configuration_id: config.data.configuration.id, business_name: input.business_name };
  const interrupted = await call(db, "setupBusinessTwin", body);
  assert.equal(interrupted.status, 503);
  const recovered = await call(db, "setupBusinessTwin", body);
  assert.equal(recovered.status, 200, JSON.stringify(recovered.data));
  assert.equal(db.rows.BusinessProfile.length, 1);
  assert.equal(db.rows.TrustProfile.length, 10);
  assert.equal(db.rows.Mission.length, 1);
});

test("an owned configuration linked to a foreign profile cannot seed or change that foreign workspace", async () => {
  const db = store({ leakyReads: true });
  const config = await call(db, "saveClientConfiguration", input);
  assert.equal(config.status, 200);
  const foreign = { id: "foreign-profile", business_name: "Other Shop",
    created_by_id: OTHER.id, client_configuration_id: config.data.configuration.id };
  db.rows.BusinessProfile.push(foreign);
  db.rows.ClientConfiguration[0].business_profile_id = foreign.id;
  const before = db.writes.length;
  const res = await call(db, "setupBusinessTwin", {
    client_configuration_id: config.data.configuration.id, business_name: input.business_name,
  });
  assert.equal(res.status, 403, JSON.stringify(res.data));
  assert.equal(db.rows.TrustProfile.length, 0);
  assert.equal(db.rows.Mission.length, 0);
  assert.equal(db.writes.length, before);
});

test("client cannot link somebody else's Business Twin to their own saved configuration", async () => {
  const db = store({ leakyReads: true });
  const config = await call(db, "saveClientConfiguration", input);
  assert.equal(config.status, 200);
  db.rows.BusinessProfile.push({ id: "foreign-profile", created_by_id: OTHER.id,
    client_configuration_id: "foreign-config", business_name: "Other Shop" });
  const before = db.writes.length;
  const result = await call(db, "saveClientConfiguration", {
    ...input, configuration_id: config.data.configuration.id,
    business_profile_id: "foreign-profile",
  });
  assert.equal(result.status, 403, JSON.stringify(result.data));
  assert.equal(db.rows.ClientConfiguration[0].business_profile_id || "", "");
  assert.equal(db.writes.length, before);
});

test("admin editing another client's configuration does not silently transfer ownership", async () => {
  const db = store();
  const created = await call(db, "saveClientConfiguration", input, OTHER);
  assert.equal(created.status, 200);
  assert.equal(db.rows.ClientConfiguration[0].owner_user_id, OTHER.id);
  const admin = { id: "admin-a", email: "admin@example.test", role: "admin" };
  const updated = await call(db, "saveClientConfiguration", {
    ...input, configuration_id: created.data.configuration.id,
    business_name: "Corrected Name",
  }, admin);
  assert.equal(updated.status, 200, JSON.stringify(updated.data));
  assert.equal(db.rows.ClientConfiguration[0].owner_user_id, OTHER.id);
  assert.equal(db.rows.ClientConfiguration[0].business_name, "Corrected Name");
});

test("a profile owned by the same client cannot be linked to the wrong configuration", async () => {
  const db = store();
  const first = await call(db, "saveClientConfiguration", input);
  assert.equal(first.status, 200);
  const second = await call(db, "saveClientConfiguration", {
    ...input, idempotency_key: "cert-idem-2", business_name: "Second Shop",
  });
  assert.equal(second.status, 200);
  db.rows.BusinessProfile.push({
    id: "profile-for-first", business_name: "First Shop",
    client_configuration_id: first.data.configuration.id,
    created_by_id: CLIENT.id,
  });
  const before = db.writes.length;
  const result = await call(db, "saveClientConfiguration", {
    ...input, idempotency_key: "cert-idem-2",
    configuration_id: second.data.configuration.id,
    business_profile_id: "profile-for-first",
  });
  assert.equal(result.status, 403, JSON.stringify(result.data));
  assert.equal(db.writes.length, before);
});

test("foreign configuration access is denied with mocked RLS (read-hidden) and when the read layer leaks a record", async () => {
  for (const leakyReads of [false, true]) {
    const db = store({ leakyReads });
    db.rows.ClientConfiguration.push({ ...input, id: "foreign-config", owner_user_id: OTHER.id, created_by_id: OTHER.id, business_profile_id: "" });
    const res = await call(db, "setupBusinessTwin", {
      client_configuration_id: "foreign-config", business_name: input.business_name,
    }, CLIENT);
    assert.ok([403,404].includes(res.status), "Must fail ownership check, got " + res.status);
    assert.equal(db.rows.BusinessProfile.length, 0);
    assert.equal(db.rows.TrustProfile.length, 0);
    assert.equal(db.rows.Mission.length, 0);
    assert.equal(db.rows.ClientConfiguration[0].owner_user_id, OTHER.id);
  }
});

test("proposal: direct client configuration writes require service role; owners can still complete setup", async()=>{
 const db=store();
 await assert.rejects(createMock(db,CLIENT).entities.ClientConfiguration.create({owner_user_id:CLIENT.id,business_name:"bypass"}),/server-mediated/);
 const first=await call(db,"saveClientConfiguration",input);
 assert.equal(first.status,200,JSON.stringify(first.data));
 assert.equal(db.writes.find(w=>w.name==="ClientConfiguration"&&w.op==="create").service,true);
 const twin=await call(db,"setupBusinessTwin",{client_configuration_id:first.data.configuration.id,business_name:input.business_name});
 assert.equal(twin.status,200,JSON.stringify(twin.data));
 const ready=await call(db,"saveClientConfiguration",{...input,configuration_id:first.data.configuration.id,business_profile_id:twin.data.profile.id,setup_status:"ready_for_review",onboarding_step:7});
 assert.equal(ready.status,200,JSON.stringify(ready.data));
 assert.equal(ready.data.configuration.setup_status,"ready_for_review");
});
test("proposal: explicit foreign or missing configuration never creates a replacement",async()=>{
 for(const id of ["foreign","missing"]){
 const db=store();db.rows.ClientConfiguration.push({id:"foreign",owner_user_id:OTHER.id,business_name:"Other"});
 const r=await call(db,"saveClientConfiguration",{...input,configuration_id:id});
 assert.equal(r.status,404);assert.equal(db.writes.length,0);
 }
});
test("proposal: unverified completion, launch and template claims have no writes",async()=>{
 for(const fields of [{setup_status:"complete"},{launch_status:"launched"},{template_id:"forged"},{setup_status:"ready_for_review"},{onboarding_step:99}]){
 const db=store();const r=await call(db,"saveClientConfiguration",{...input,...fields});
 assert.ok([400,403,409].includes(r.status),JSON.stringify(r));assert.equal(db.writes.length,0);
 }
});
test("proposal: admin cannot cross-link different owners or unbound profiles",async()=>{
 for(const creator of [OTHER.id,CLIENT.id]){
 const db=store(); const c=await call(db,"saveClientConfiguration",input);
 db.rows.BusinessProfile.push({id:"bad",created_by_id:creator,client_configuration_id:creator===CLIENT.id?"":c.data.configuration.id});
 const before=db.writes.length;
 const r=await call(db,"saveClientConfiguration",{...input,configuration_id:c.data.configuration.id,business_profile_id:"bad"},{id:"admin",role:"admin"});
 assert.equal(r.status,403);assert.equal(db.writes.length,before);
 }
});
test("proposal: setup rejects mismatched same-owner links before child writes",async()=>{
 const db=store();const c=await call(db,"saveClientConfiguration",input);
 db.rows.BusinessProfile.push({id:"bad",created_by_id:CLIENT.id,client_configuration_id:"different"});
 db.rows.ClientConfiguration[0].business_profile_id="bad";const before=db.writes.length;
 const r=await call(db,"setupBusinessTwin",{client_configuration_id:c.data.configuration.id,business_name:input.business_name});
 assert.equal(r.status,403);assert.equal(db.writes.length,before);
});
test("proposal: admin-assisted recovery preserves the client owner of missing trust seeds",async()=>{
 const db=store();const c=await call(db,"saveClientConfiguration",input,OTHER);
 db.rows.BusinessProfile.push({id:"owned",created_by_id:OTHER.id,client_configuration_id:c.data.configuration.id});
 db.rows.ClientConfiguration[0].business_profile_id="owned";
 const r=await call(db,"setupBusinessTwin",{client_configuration_id:c.data.configuration.id,business_name:input.business_name},{id:"admin",role:"admin"});
 assert.equal(r.status,200,JSON.stringify(r.data));
 assert.ok(db.rows.TrustProfile.every(t=>t.owner_user_id===OTHER.id));
});
test("proposal: admin cannot accidentally create an admin-owned Twin for another client",async()=>{
 const db=store();const c=await call(db,"saveClientConfiguration",input,OTHER);const before=db.writes.length;
 const r=await call(db,"setupBusinessTwin",{client_configuration_id:c.data.configuration.id,business_name:input.business_name},{id:"admin",role:"admin"});
 assert.equal(r.status,409);assert.equal(db.writes.length,before);
});
test("proposal: a missing linked profile blocks replacement and child writes",async()=>{
 const db=store();const c=await call(db,"saveClientConfiguration",input);db.rows.ClientConfiguration[0].business_profile_id="missing";
 const before=db.writes.length;
 const r=await call(db,"setupBusinessTwin",{client_configuration_id:c.data.configuration.id,business_name:input.business_name});
 assert.equal(r.status,404);assert.equal(db.writes.length,before);
});
test("proposal: retry does not downgrade ready status or fabricate template provenance",async()=>{
 const db=store();const c=await call(db,"saveClientConfiguration",{...input,created_from_template:true});
 assert.equal(c.data.configuration.created_from_template,false);
 const t=await call(db,"setupBusinessTwin",{client_configuration_id:c.data.configuration.id,business_name:input.business_name});
 const ready=await call(db,"saveClientConfiguration",{...input,configuration_id:c.data.configuration.id,business_profile_id:t.data.profile.id,setup_status:"ready_for_review",onboarding_step:7});
 assert.equal(ready.status,200);
 const retry=await call(db,"saveClientConfiguration",{...input,configuration_id:c.data.configuration.id,setup_status:"configuring"});
 assert.equal(retry.status,200);assert.equal(retry.data.configuration.setup_status,"ready_for_review");assert.equal(retry.data.configuration.onboarding_step,7);
});

