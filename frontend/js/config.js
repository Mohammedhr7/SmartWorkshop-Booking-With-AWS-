/**
 * SmartWorkshop Frontend Configuration
 *
 * Set API_BASE_URL to your deployed Amazon API Gateway stage URL, e.g.:
 *   API_BASE_URL: "https://abc123xyz.execute-api.eu-west-1.amazonaws.com/prod"
 *
 * Leave API_BASE_URL empty ("") to run in local Demo Simulation Mode
 * while the AWS backend is being provisioned.
 */
window.SMARTWORKSHOP_CONFIG = {
  API_BASE_URL: "",
  ENDPOINTS: {
    WORKSHOPS: "/workshops",
    BOOKINGS: "/bookings"
  },
  REQUEST_TIMEOUT_MS: 10000
};
