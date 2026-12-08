import CryptoJS from "crypto-js";
import "server-only";

export class CryptoJSService {
  public static encrypt(value: string, key: string): string {
    if (!key) throw new Error("CRYPTOJS_SECRET_KEY is not defined in the environment variables.");

    return CryptoJS.AES.encrypt(value, key).toString();
  }

  public static decrypt(encryptedValue: string, key: string): string {
    if (!key) throw new Error("CRYPTOJS_SECRET_KEY is not defined in the environment variables.");

    const bytes = CryptoJS.AES.decrypt(encryptedValue, key);
    return bytes.toString(CryptoJS.enc.Utf8);
  }
}
