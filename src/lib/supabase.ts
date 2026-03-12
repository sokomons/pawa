// Mock Supabase client that uses localStorage for data persistence
// This allows the app to function without a real Supabase connection
// The user can "link it in Vercel" later by providing real environment variables

const getStorageItem = (key: string) => JSON.parse(localStorage.getItem(key) || '[]');
const setStorageItem = (key: string, data: any) => localStorage.setItem(key, JSON.stringify(data));

const mockFrom = (table: string) => {
  const storageKey = `alakara_mock_${table}`;
  
  return {
    select: (columns: string = '*') => ({
      eq: (col: string, val: any) => ({
        eq: (col2: string, val2: any) => ({
          single: async () => {
            const data = getStorageItem(storageKey);
            const item = data.find((i: any) => i[col] === val && i[col2] === val2);
            return { data: item || null, error: null };
          },
          async then(cb: any) {
            const data = getStorageItem(storageKey);
            const filtered = data.filter((i: any) => i[col] === val && i[col2] === val2);
            return cb({ data: filtered, error: null });
          }
        }),
        single: async () => {
          const data = getStorageItem(storageKey);
          const item = data.find((i: any) => i[col] === val);
          return { data: item || null, error: null };
        },
        async then(cb: any) {
          const data = getStorageItem(storageKey);
          const filtered = data.filter((i: any) => i[col] === val);
          return cb({ data: filtered, error: null });
        }
      }),
      single: async () => {
        const data = getStorageItem(storageKey);
        return { data: data[0] || null, error: null };
      },
      async then(cb: any) {
        const data = getStorageItem(storageKey);
        return cb({ data, error: null });
      }
    }),
    insert: (item: any) => ({
      select: () => ({
        single: async () => {
          const data = getStorageItem(storageKey);
          const newItem = { id: Math.random().toString(36).slice(2, 11), ...item };
          data.push(newItem);
          setStorageItem(storageKey, data);
          return { data: newItem, error: null };
        }
      }),
      async then(cb: any) {
        const data = getStorageItem(storageKey);
        const items = Array.isArray(item) ? item : [item];
        const newItems = items.map(i => ({ id: Math.random().toString(36).slice(2, 11), ...i }));
        data.push(...newItems);
        setStorageItem(storageKey, data);
        return cb({ data: newItems, error: null });
      }
    }),
    update: (updates: any) => ({
      eq: (col: string, val: any) => ({
        async then(cb: any) {
          const data = getStorageItem(storageKey);
          const index = data.findIndex((i: any) => i[col] === val);
          if (index !== -1) {
            data[index] = { ...data[index], ...updates };
            setStorageItem(storageKey, data);
          }
          return cb({ data: data[index], error: null });
        }
      })
    }),
    upsert: (items: any) => ({
      async then(cb: any) {
        const data = getStorageItem(storageKey);
        const itemsArray = Array.isArray(items) ? items : [items];
        itemsArray.forEach(item => {
          const index = data.findIndex((i: any) => i.id === item.id);
          if (index !== -1) {
            data[index] = { ...data[index], ...item };
          } else {
            data.push({ id: Math.random().toString(36).slice(2, 11), ...item });
          }
        });
        setStorageItem(storageKey, data);
        return cb({ data: itemsArray, error: null });
      }
    }),
    delete: () => ({
      eq: (col: string, val: any) => ({
        async then(cb: any) {
          const data = getStorageItem(storageKey);
          const filtered = data.filter((i: any) => i[col] !== val);
          setStorageItem(storageKey, filtered);
          return cb({ data: null, error: null });
        }
      })
    })
  };
};

export const supabase: any = {
  from: mockFrom,
  auth: {
    getSession: async () => {
      const user = JSON.parse(localStorage.getItem('alakara_mock_user') || 'null');
      return { data: { session: user ? { user } : null }, error: null };
    },
    signInWithPassword: async ({ email, password }: any) => {
      // Check against mock profiles
      const profiles = getStorageItem('alakara_mock_profiles');
      const profile = profiles.find((p: any) => p.email === email && (p.password === password || !p.password));
      
      if (profile) {
        const user = { id: profile.id, email: profile.email, user_metadata: { role: profile.role } };
        localStorage.setItem('alakara_mock_user', JSON.stringify(user));
        return { data: { user, session: {} }, error: null };
      }
      
      // Fallback for default accounts
      if (email.includes('admin') || email.includes('principal') || email.includes('teacher')) {
        const user = { id: 'mock-id', email, user_metadata: { role: email.split('@')[0] } };
        localStorage.setItem('alakara_mock_user', JSON.stringify(user));
        return { data: { user, session: {} }, error: null };
      }

      return { data: { user: null }, error: { message: 'Invalid credentials' } };
    },
    signUp: async ({ email, password, options }: any) => {
      const user = { id: Math.random().toString(36).slice(2, 11), email, ...options?.data };
      localStorage.setItem('alakara_mock_user', JSON.stringify(user));
      
      // Also save to profiles table
      const profiles = getStorageItem('alakara_mock_profiles');
      profiles.push({ ...user, role: options?.data?.role || 'user' });
      setStorageItem('alakara_mock_profiles', profiles);
      
      return { data: { user }, error: null };
    },
    signOut: async () => {
      localStorage.removeItem('alakara_mock_user');
      return { error: null };
    },
  },
  storage: {
    from: (bucket: string) => ({
      upload: async () => ({ data: { path: 'mock-path' }, error: null }),
      getPublicUrl: () => ({ data: { publicUrl: 'https://picsum.photos/200' } }),
      list: async () => ({ data: [], error: null }),
    })
  }
};
