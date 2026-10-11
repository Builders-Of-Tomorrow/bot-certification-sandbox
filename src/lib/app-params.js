const isNode = typeof window === 'undefined';
const memoryStore = new Map();
const memoryStorage = {
	getItem: (key) => memoryStore.has(key) ? memoryStore.get(key) : null,
	setItem: (key, value) => memoryStore.set(key, String(value)),
	removeItem: (key) => memoryStore.delete(key),
};
const storage = isNode ? memoryStorage : window.localStorage;
const viteEnv = /** @type {any} */ (import.meta).env || {};

const toSnakeCase = (str) => {
	return str.replace(/([A-Z])/g, '_$1').toLowerCase();
}

const getAppParamValue = (paramName, { defaultValue = undefined, removeFromUrl = false } = {}) => {
	if (isNode) {
		return defaultValue;
	}
	const storageKey = `base44_${toSnakeCase(paramName)}`;
	const urlParams = new URLSearchParams(window.location.search);
	const searchParam = urlParams.get(paramName);
	if (removeFromUrl) {
		urlParams.delete(paramName);
		const newUrl = `${window.location.pathname}${urlParams.toString() ? `?${urlParams.toString()}` : ""
			}${window.location.hash}`;
		window.history.replaceState({}, document.title, newUrl);
	}
	if (searchParam) {
		storage.setItem(storageKey, searchParam);
		return searchParam;
	}
	if (defaultValue) {
		storage.setItem(storageKey, defaultValue);
		return defaultValue;
	}
	const storedValue = storage.getItem(storageKey);
	if (storedValue) {
		return storedValue;
	}
	return null;
}

const getAppParams = () => {
	// The SDK uses this query flag to clear a session during logout. Consume it
	// once from the URL; never persist it, or every later reload clears a fresh login.
	const url = new URL(window.location.href);
	const shouldClearAccessToken = url.searchParams.get('clear_access_token') === 'true';
	if (url.searchParams.has('clear_access_token')) {
		url.searchParams.delete('clear_access_token');
		window.history.replaceState({}, document.title, `${url.pathname}${url.search}${url.hash}`);
	}
	storage.removeItem('base44_clear_access_token'); // purge any flag saved by earlier versions
	if (shouldClearAccessToken) {
		storage.removeItem('base44_access_token');
		storage.removeItem('token');
	}
	// Verified production app ID for BOT's OS Masters. Acts as the authoritative
	// fallback when VITE_BASE44_APP_ID is not injected at build time, so a stale
	// localStorage/URL value (e.g. from a cloned source app) can never send the
	// wrong app ID to the public-settings endpoint ("App not found"). A correctly
	// injected VITE_BASE44_APP_ID always wins, keeping clones portable.
	const PRODUCTION_APP_ID = "6aa32056f1351f25c4de0d2b";
	const authoritativeAppId = viteEnv.VITE_BASE44_APP_ID || PRODUCTION_APP_ID;
	const resolvedAppId = getAppParamValue("app_id", { defaultValue: authoritativeAppId });
	const appId = (resolvedAppId !== authoritativeAppId)
		? authoritativeAppId
		: resolvedAppId;
	if (appId !== resolvedAppId) storage.setItem('base44_app_id', appId);
	return {
		appId,
		token: getAppParamValue("access_token", { removeFromUrl: true }),
		fromUrl: getAppParamValue("from_url", { defaultValue: window.location.href }),
		functionsVersion: getAppParamValue("functions_version", { defaultValue: viteEnv.VITE_BASE44_FUNCTIONS_VERSION }),
		appBaseUrl: getAppParamValue("app_base_url", { defaultValue: viteEnv.VITE_BASE44_APP_BASE_URL }),
	}
}


export const appParams = {
	...getAppParams()
}