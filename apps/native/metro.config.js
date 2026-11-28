// Metro config: this app is outside the npm workspaces (its own React), but shares the source of
// `packages/*`. The shared packages are watched and mapped by name; their dependencies (zod,
// ts-fsrs) fall back to this app's node_modules when the root one is not installed.
const path = require("node:path");
const { getDefaultConfig } = require("expo/metro-config");

const projectRoot = __dirname;
const packagesRoot = path.resolve(projectRoot, "../../packages");
const shared = ["core", "schemas"];

const config = getDefaultConfig(projectRoot);

config.watchFolders = [...config.watchFolders, packagesRoot];
config.resolver.nodeModulesPaths = [path.resolve(projectRoot, "node_modules")];
config.resolver.extraNodeModules = Object.fromEntries(
  shared.map((name) => [`@dailylingua/${name}`, path.join(packagesRoot, name)]),
);

module.exports = config;
