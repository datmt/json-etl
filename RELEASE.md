# Creating Releases

This document explains how to create releases for the JSON ETL Transformer.

## Automated Build Process

When you push a tag to the repository, GitHub Actions will automatically build distributions for all platforms:

### Supported Platforms

- **Windows**: `.exe` installer and portable versions
- **macOS**: `.dmg` disk image and `.zip` portable version
- **Linux**: `.deb`, `.rpm`, and `.tar.gz` packages

### How to Create a Release

1. **Update version** (if needed):
   ```bash
   # Update version in package.json
   npm version patch  # or minor, major
   ```

2. **Push a tag**:
   ```bash
   git tag v1.0.0
   git push origin v1.0.0
   ```

3. **Automatic build**: GitHub Actions will:
   - Build the application on Ubuntu, Windows, and macOS
   - Create distribution packages for each platform
   - Generate a GitHub release with all artifacts
   - Auto-generate release notes

### Version Format

Tags must follow semantic versioning: `v1.0.0`, `v1.0.1`, etc.

### Build Artifacts

After the build completes, you'll find these files in the GitHub release:

#### Windows
- `JSON ETL Transformer Setup 1.0.0.exe` - Installer
- `JSON ETL Transformer-1.0.0-win32-x64.zip` - Portable

#### macOS
- `JSON ETL Transformer-1.0.0.dmg` - Disk image
- `JSON ETL Transformer-1.0.0-mac.zip` - Portable

#### Linux
- `json-etl-transformer_1.0.0_amd64.deb` - Debian/Ubuntu package
- `json-etl-transformer-1.0.0-1.x86_64.rpm` - RedHat/Fedora package
- `json-etl-transformer-1.0.0.tar.gz` - Portable archive

### Manual Testing

You can test the build process locally:

```bash
# Build for current platform only
npm run make

# The built files will be in the 'out' directory
ls -la out/make/
```

### Troubleshooting

If a build fails:
1. Check the GitHub Actions logs for detailed error messages
2. Ensure all dependencies are properly installed
3. Verify the forge configuration is correct
4. Test locally with `npm run make`

### Release Notes

Release notes are automatically generated based on commits since the last release. You can edit them after the release is created.