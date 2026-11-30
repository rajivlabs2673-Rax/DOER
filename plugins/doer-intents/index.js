// Adds DoerIntents.swift (the "Is DOER Locked?" Shortcuts action) to the main app target.
// App Intents must be in the app target itself so Shortcuts can discover them.
const fs = require('fs');
const path = require('path');
const { IOSConfig, withDangerousMod, withXcodeProject } = require('expo/config-plugins');

const FILE = 'DoerIntents.swift';
// eslint-disable-next-line no-undef -- Node CommonJS global
const DIR = __dirname;

module.exports = function withDoerIntents(config) {
  config = withDangerousMod(config, [
    'ios',
    (cfg) => {
      const projectName = IOSConfig.XcodeUtils.getProjectName(cfg.modRequest.projectRoot);
      fs.copyFileSync(
        path.join(DIR, FILE),
        path.join(cfg.modRequest.platformProjectRoot, projectName, FILE),
      );
      return cfg;
    },
  ]);

  return withXcodeProject(config, (cfg) => {
    const projectName = IOSConfig.XcodeUtils.getProjectName(cfg.modRequest.projectRoot);
    const filepath = `${projectName}/${FILE}`;
    if (!cfg.modResults.hasFile(filepath)) {
      IOSConfig.XcodeUtils.addBuildSourceFileToGroup({
        filepath,
        groupName: projectName,
        project: cfg.modResults,
      });
    }
    return cfg;
  });
};
