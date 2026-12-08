export class SessionStorageService {
  /**
   * Sets the given value to the session storage with the given key.
   *
   * @param    {string} key    The key to be used in the session storage.
   * @param    {T}      value  The value to be set in the session storage.
   * @returns  {void}
   */
  public static setItem<T>(key: string, value: T): void {
    sessionStorage.setItem(key, JSON.stringify(value));
  }

  /**
   * Gets the value from the session storage with the given key.
   *
   * @param    {string} key  The key to be used in the session storage.
   * @returns  {T | undefined} The parsed value or undefined when it is missing or invalid.
   */
  public static getItem<T>(key: string): T | undefined {
    const value = sessionStorage.getItem(key);
    if (value === null) return undefined;

    try {
      return JSON.parse(value) as T;
    } catch {
      sessionStorage.removeItem(key);
      return undefined;
    }
  }

  /**
   * Removes the value from the session storage with the given key.
   *
   * @param    {string} key  The key to be used in the session storage.
   * @returns  {void}
   */
  public static removeItem(key: string): void {
    sessionStorage.removeItem(key);
  }
}
