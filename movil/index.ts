import "./src/device/tasks"; // first: Android may load this file only to run a task, without any screen
import { registerRootComponent } from "expo";
import App from "./src/App";

registerRootComponent(App);
