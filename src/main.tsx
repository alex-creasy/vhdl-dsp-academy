import { render } from "preact";
import App from "~/app";
import "./styles/app.css";

const root = document.getElementById("root");
if (!root) throw new Error("#root not found in app.html");
render(<App />, root);
