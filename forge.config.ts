import type { ForgeConfig } from "@electron-forge/shared-types";
import { MakerSquirrel } from "@electron-forge/maker-squirrel";
import { MakerZIP } from "@electron-forge/maker-zip";
import { MakerDeb } from "@electron-forge/maker-deb";
import { MakerRpm } from "@electron-forge/maker-rpm";
import { MakerFlatpak } from "@electron-forge/maker-flatpak";
import { PublisherGithub } from "@electron-forge/publisher-github";
import { VitePlugin } from "@electron-forge/plugin-vite";
import { FusesPlugin } from "@electron-forge/plugin-fuses";
import { FuseV1Options, FuseVersion } from "@electron/fuses";

const config: ForgeConfig = {
  packagerConfig: {
    asar: true,
    executableName: "json-etl",
    name: "json-etl",
  },
  rebuildConfig: {},
  makers: [
    // Windows (installer and portable)
    new MakerSquirrel({
      name: "json-etl",
    }),
    // macOS (ZIP for portable)
    new MakerZIP({}, ["darwin"]),
    // Linux (Flatpak - universal across all distributions)
    new MakerFlatpak({
      name: "json-etl",
      icon: "./assets/icon.png",
    }),
    // Linux (Deb for Ubuntu/Debian)
    new MakerDeb({
      options: {
        name: "json-etl",
        icon: "./assets/icon.png",
      },
    }),
    // Linux (RPM for RedHat/Fedora)
    new MakerRpm({
      options: {
        name: "json-etl",
        icon: "./assets/icon.png",
      },
    }),
  ],
  publishers: [
    new PublisherGithub({
      repository: {
        owner: "LuanRoger",
        name: "json-etl",
      },
      draft: false,
      prerelease: false,
    }),
  ],
  plugins: [
    new VitePlugin({
      build: [
        {
          entry: "src/main.ts",
          config: "vite.main.config.mts",
          target: "main",
        },
        {
          entry: "src/preload.ts",
          config: "vite.preload.config.mts",
          target: "preload",
        },
      ],
      renderer: [
        {
          name: "main_window",
          config: "vite.renderer.config.mts",
        },
      ],
    }),

    new FusesPlugin({
      version: FuseVersion.V1,
      [FuseV1Options.RunAsNode]: false,
      [FuseV1Options.EnableCookieEncryption]: true,
      [FuseV1Options.EnableNodeOptionsEnvironmentVariable]: false,
      [FuseV1Options.EnableNodeCliInspectArguments]: false,
      [FuseV1Options.EnableEmbeddedAsarIntegrityValidation]: true,
      [FuseV1Options.OnlyLoadAppFromAsar]: true,
    }),
  ],
};

export default config;
