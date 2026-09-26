import type { Provider } from "../types";
import { ACTION_IDS, PROVIDER_TYPES } from "../constants";
import {
  httpRequest,
  simulateHttpRequest,
  httpRequestConfig,
} from "./actions/http-request";
import { condition, simulateCondition, conditionConfig } from "./actions/condition";

export const system: Provider = {
  type: PROVIDER_TYPES.SYSTEM,
  label: "System",
  description: "System actions",
  requiresCredential: false,
  formFields: [],

  actions: [
    {
      id: ACTION_IDS.HTTP_REQUEST,
      label: "HTTP Request",
      description: "Make an HTTP request",
      run: httpRequest,
      simulate: simulateHttpRequest,
      config: httpRequestConfig,
    },
    {
      id: ACTION_IDS.CONDITION,
      label: "Condition",
      description: "Check a condition",
      run: condition,
      simulate: simulateCondition,
      config: conditionConfig,
    },
  ],
};
