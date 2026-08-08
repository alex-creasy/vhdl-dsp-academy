import { render } from "preact";
import App from "~/app";

/* Both stylesheets, imported here in the order they must apply.
 *
 * styles.css used to be a <link> in index.html while app.css was
 * imported by this file, which meant "which rule wins" depended on
 * whether Vite happened to inject its <style> before or after that link
 * -- in dev, in a production build, and in the Python helper's static
 * serving, potentially differently.
 *
 * Twenty selectors are defined in both files. app.css is the one meant
 * to win: its own header says it layers on top. Importing them in order
 * says that to the bundler instead of hoping.
 */
import "../styles.css";
import "./styles/app.css";

const root = document.getElementById("root");
if (!root) throw new Error("#root not found in app.html");
render(<App />, root);
