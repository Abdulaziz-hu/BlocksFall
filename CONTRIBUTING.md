# Contributing to BlocksFall

Thanks for wanting to contribute to BlocksFall! This guide keeps contributions simple and consistent with the project.

## Ways to Contribute

- **Report bugs** via [GitHub Issues](https://github.com/Abdulaziz-hu/BlocksFall/issues) with steps to reproduce and your Chrome version.
- **Suggest features** or gameplay tweaks by opening an issue before writing code.
- **Submit pull requests** for bug fixes, UI polish, or small improvements.

## Local Setup

1. Fork the repository and clone your fork.
2. Open `chrome://extensions` in Chrome and enable **Developer mode**.
3. Click **Load unpacked** and select the `BlocksFall` folder.
4. Click the **BlocksFall** icon in the toolbar to launch `game.html`.
5. After editing files, click the reload icon on the extension card in `chrome://extensions` and refresh the game tab.

## Project Structure

- `manifest.json`: Extension manifest and permissions.
- `background.js`: Opens the game tab when the extension icon is clicked.
- `game.html`: Main game page markup.
- `game.js`: Core falling-block game logic.
- `style.css`: Layout and Dark/Light theme styling.
- `icons/`: Toolbar and store icons (`icon16.png`, `icon48.png`, `icon128.png`).
- `assets/`: SVG branding assets (`logo-mark.svg`, `wordmark.svg`).
- `screenshots/`: README and Chrome Web Store screenshots.
- `LEGAL.md` & `LICENSE`: Legal, privacy, and licensing terms.

## Guidelines

- **Keep it lightweight:** No external frameworks, build steps, or third-party dependencies.
- **Respect both themes:** Test UI changes in both Dark and Light themes.
- **Keep permissions minimal:** Do not add new permissions to `manifest.json` unless strictly necessary.
- **No tracking:** Do not add analytics, telemetry, or external network requests.
- **Packaging:** Do not commit `.zip` builds in pull requests. Chrome Web Store packages should only contain runtime files (`manifest.json`, `background.js`, `game.html`, `game.js`, `style.css`, `icons/`, and `assets/`).

## Submitting a Pull Request

1. Create a branch for your changes.
2. Keep commits focused and clear.
3. Test your changes locally in Chrome.
4. Open a pull request describing what changed and why. Include screenshots for visual updates (optional screenshots).

## License

By contributing, you agree that your contributions will be licensed under the terms in [LICENSE](LICENSE).
