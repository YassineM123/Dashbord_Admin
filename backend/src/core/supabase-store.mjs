/**
 * Supabase PostgREST Document Store Adapter
 * Provides zero-dependency, transactional cloud persistence for all dashboard resources
 * using Supabase's native REST API.
 */

export class SupabaseStore {
  constructor({ supabaseUrl, serviceRoleKey, fallbackStore }) {
    this.supabaseUrl = String(supabaseUrl || '').replace(/\/+$/, '');
    this.serviceRoleKey = serviceRoleKey;
    this.fallbackStore = fallbackStore;
    this.cache = new Map();
    this.table = 'app_documents';
  }

  get headers() {
    return {
      'Content-Type': 'application/json',
      apikey: this.serviceRoleKey,
      Authorization: `Bearer ${this.serviceRoleKey}`,
    };
  }

  async read(resourceName, defaultValue) {
    if (this.cache.has(resourceName)) {
      return this.cache.get(resourceName);
    }

    if (!this.supabaseUrl || !this.serviceRoleKey) {
      if (this.fallbackStore) {
        return this.fallbackStore.read(resourceName, defaultValue);
      }
      return defaultValue;
    }

    try {
      const url = `${this.supabaseUrl}/rest/v1/${this.table}?key=eq.${encodeURIComponent(resourceName)}&select=data`;
      const response = await fetch(url, {
        method: 'GET',
        headers: this.headers,
      });

      if (!response.ok) {
        console.warn(`[SupabaseStore] Read failed (${response.status}), falling back to local store for ${resourceName}`);
        if (this.fallbackStore) return this.fallbackStore.read(resourceName, defaultValue);
        return defaultValue;
      }

      const rows = await response.json();
      if (Array.isArray(rows) && rows.length > 0 && rows[0].data !== undefined) {
        const data = rows[0].data;
        this.cache.set(resourceName, data);
        return data;
      }

      // If document doesn't exist yet, seed it with defaultValue (or local data if available)
      let initialData = defaultValue;
      if (this.fallbackStore) {
        try {
          initialData = await this.fallbackStore.read(resourceName, defaultValue);
        } catch (_e) {
          initialData = defaultValue;
        }
      }

      await this.write(resourceName, initialData);
      return initialData;
    } catch (error) {
      console.warn(`[SupabaseStore] Network error reading ${resourceName}:`, error.message);
      if (this.fallbackStore) return this.fallbackStore.read(resourceName, defaultValue);
      return defaultValue;
    }
  }

  async write(resourceName, value) {
    this.cache.set(resourceName, value);

    // Sync to local disk backup if fallbackStore is available
    if (this.fallbackStore) {
      void this.fallbackStore.write(resourceName, value).catch(() => {});
    }

    if (!this.supabaseUrl || !this.serviceRoleKey) {
      return value;
    }

    try {
      const url = `${this.supabaseUrl}/rest/v1/${this.table}`;
      const response = await fetch(url, {
        method: 'POST',
        headers: {
          ...this.headers,
          Prefer: 'resolution=merge-duplicates,return=representation',
        },
        body: JSON.stringify({
          key: resourceName,
          data: value,
          updated_at: new Date().toISOString(),
        }),
      });

      if (!response.ok) {
        console.warn(`[SupabaseStore] Write failed (${response.status}) for ${resourceName}`);
      }
    } catch (error) {
      console.warn(`[SupabaseStore] Network error writing ${resourceName}:`, error.message);
    }

    return value;
  }
}
