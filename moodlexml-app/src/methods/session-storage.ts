import { ClientCryptoJSService } from "./cryptojs-client";

export class SessionStorageService {
  /**
   * Sets the given value to the session storage with the given key.
   *
   * @param    {string} key    The key to be used in the session storage.
   * @param    {T}      value  The value to be set in the session storage.
   * @returns  {void}
   */
  public static setItem<T>(key: string, value: T): void {
    const encryptedValue = ClientCryptoJSService.encrypt(JSON.stringify(value), key);
    sessionStorage.setItem(key, encryptedValue);
  }

  /**
   * Gets the value from the session storage with the given key.
   *
   * @param    {string} key  The key to be used in the session storage.
   * @returns  {T}           The value from the session storage.
   */
  public static getItem<T>(key: string): T {
    const value = sessionStorage.getItem(key);
    const decryptedValue = ClientCryptoJSService.decrypt(value ?? "", key);

    return "string" === typeof value ? (JSON.parse(decryptedValue) as T) : (decryptedValue as T);
  }

  /**
   * Removes the value from the session storage with the given key.
   *
   * @param    {string} key  The key to be used in the session storage.
   * @returns  {void}
   */
  public static removeItem<T>(key: string): void {
    sessionStorage.removeItem(key);
  }
}
