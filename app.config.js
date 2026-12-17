// Extends app.json. WEB_BASE_URL lets the web build live in a sub-folder,
// e.g. WEB_BASE_URL=/fitale for https://<user>.github.io/fitale/
module.exports = ({ config }) => ({
  ...config,
  experiments: {
    ...config.experiments,
    ...(process.env.WEB_BASE_URL ? { baseUrl: process.env.WEB_BASE_URL } : {}),
  },
});
