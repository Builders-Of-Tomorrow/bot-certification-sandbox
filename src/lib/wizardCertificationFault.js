// Narrow fault injection for the approved clone's real-session certification.
// No effect without an explicit query flag, exact Test host, tester and fixture name.
export function discardWizardConfigurationResponseForCertification(user, businessName) {
  const params = new URLSearchParams(window.location.search);
  if (window.location.hostname !== "share--bot-certification-sandbox.base44.app" ||
      user?.id !== "6acc34b3546d02940c189f28" || user?.role !== "user" ||
      businessName !== "BOT_TEST_WIZARD_RECOVERY_20261012" ||
      params.get("cert_wizard_fault") !== "configuration_response") return;
  const marker = "bot_cert_wizard_config_response_discarded:20261012";
  if (sessionStorage.getItem(marker) === "used") return;
  sessionStorage.setItem(marker, "used");
  throw new Error("Certification Test: the saved configuration response was deliberately discarded before its ID was stored. Reload this page and retry the same setup.");
}
