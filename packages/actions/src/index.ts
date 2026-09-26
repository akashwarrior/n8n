import { resend } from "./resend";
import { system } from "./system";
import { triggers } from "./triggers";
import type { Provider, RegistryAction } from "./types";

export const PROVIDERS: Provider[] = [triggers, resend, system];

export const ACTION_REGISTRY: Record<string, Record<string, RegistryAction>> =
  Object.fromEntries(
    PROVIDERS.map((provider) => [
      provider.type,
      Object.fromEntries(
        provider.actions.map((action) => [
          action.id,
          {
            run: action.run,
            simulate: action.simulate,
            requiresCredential: provider.requiresCredential,
          } satisfies RegistryAction,
        ]),
      ),
    ]),
  );

export { ACTION_IDS, PROVIDER_TYPES } from "./constants";
export type { ProviderType } from "./constants";
export type { Provider, RegistryAction } from "./types";