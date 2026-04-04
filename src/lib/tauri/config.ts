import { invoke } from "@tauri-apps/api/core";

export async function getConfig(): Promise<Record<string, string>> {
  return invoke("get_config");
}

export async function setConfig(key: string, value: string): Promise<void> {
  return invoke("set_config", { entry: { key, value } });
}

export async function getDownloadPath(): Promise<string> {
  return invoke("get_download_path");
}
