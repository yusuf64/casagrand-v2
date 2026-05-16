const DEFAULT_WEBSITE_ID = "2";

const PROJECT_CONFIG_BUILDERS = {
};

function normalizeProjectConfig(config = {}) {
  return {
    salesforceProjectName: String(config.salesforceProjectName || "").trim(),
    tertiarySource: String(config.tertiarySource || "").trim(),
    websiteId: String(config.websiteId || DEFAULT_WEBSITE_ID).trim(),
    leadSource: String(config.leadSource || "Digital").trim() || "Digital",
    unitType: String(config.unitType || "Residential").trim() || "Residential",
  };
}

export function resolveLeadProjectConfig({ projectKey, projectConfig } = {}) {
  if (projectConfig) {
    const normalized = normalizeProjectConfig(projectConfig);

    if (!normalized.salesforceProjectName || !normalized.tertiarySource) {
      throw new Error("Missing required project config");
    }

    return {
      projectKey,
      ...normalized,
    };
  }

  const configBuilder = PROJECT_CONFIG_BUILDERS[projectKey];

  if (!configBuilder) {
    throw new Error(`Missing project config for project key: ${projectKey}`);
  }

  return {
    projectKey,
    ...normalizeProjectConfig(configBuilder()),
  };
}
