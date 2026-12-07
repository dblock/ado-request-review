import * as sdk from "azure-devops-extension-sdk";
import { main } from "./main.js";

main({ sdk, document, fetch: (...parameters) => fetch(...parameters) });
