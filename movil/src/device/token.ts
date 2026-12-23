// The device token: only in the system's secure storage, never in SQLite or in a log.
import * as SecureStore from "expo-secure-store";

const KEY = "device-token";

export const readToken = (): Promise<string | null> => SecureStore.getItemAsync(KEY);
export const saveToken = (token: string): Promise<void> => SecureStore.setItemAsync(KEY, token);
export const deleteToken = (): Promise<void> => SecureStore.deleteItemAsync(KEY);
