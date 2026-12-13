const fs = require("node:fs");
const path = require("node:path");

const WORKSPACE_DIRS = ["apps", "packages"];
const CROSS_CUTTING_SCOPES = ["deps", "config", "ci", "release"];

function readWorkspaceScopes() {
  return WORKSPACE_DIRS.flatMap((dir) => {
    const absolute = path.join(__dirname, dir);
    if (!fs.existsSync(absolute)) return [];
    return fs
      .readdirSync(absolute, { withFileTypes: true })
      .filter((entry) => entry.isDirectory())
      .map((entry) => entry.name);
  });
}

module.exports = [...new Set([...readWorkspaceScopes(), ...CROSS_CUTTING_SCOPES])];
