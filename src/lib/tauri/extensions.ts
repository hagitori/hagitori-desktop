import { invoke } from "@tauri-apps/api/core";
import type {
  ExtensionCatalog,
  ExtensionMeta,
  ExtensionUpdateInfo,
  InstalledExtension,
} from "@/types";

export async function setExtensionLang(
  extensionId: string,
  lang: string,
): Promise<void> {
  return invoke("set_extension_lang", { extensionId, lang });
}

export async function listExtensions(): Promise<ExtensionMeta[]> {
  return invoke("list_extensions");
}

export async function fetchCatalog(): Promise<ExtensionCatalog> {
  return invoke("fetch_catalog");
}

export async function checkExtensionUpdates(
  catalog?: ExtensionCatalog,
): Promise<ExtensionUpdateInfo[]> {
  return invoke("check_extension_updates", { catalog: catalog ?? null });
}

export async function installCatalogExtension(
  extensionId: string,
  catalog: ExtensionCatalog,
): Promise<void> {
  return invoke("install_catalog_extension", { extensionId, catalog });
}

export async function updateCatalogExtension(
  extensionId: string,
  catalog: ExtensionCatalog,
): Promise<void> {
  return invoke("update_catalog_extension", { extensionId, catalog });
}

export async function removeCatalogExtension(extensionId: string): Promise<void> {
  return invoke("remove_catalog_extension", { extensionId });
}

export async function listInstalledExtensions(): Promise<InstalledExtension[]> {
  return invoke("list_installed_extensions");
}

export async function setExtensionAutoUpdate(
  extensionId: string,
  enabled: boolean,
): Promise<void> {
  return invoke("set_extension_auto_update", { extensionId, enabled });
}

export async function setCatalogUrl(url: string): Promise<void> {
  return invoke("set_catalog_url", { url });
}

export interface AutoUpdatedEntry {
  id: string;
  name: string;
  fromVersion: number;
  toVersion: number;
}

export interface AutoUpdateFailure {
  id: string;
  name: string;
  error: string;
}

export interface AutoUpdateResult {
  updated: AutoUpdatedEntry[];
  failed: AutoUpdateFailure[];
  skipped: number;
  upToDate: number;
}

export async function autoUpdateExtensions(): Promise<AutoUpdateResult> {
  return invoke("auto_update_extensions");
}
