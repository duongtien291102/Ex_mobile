import { Btn } from './src/intake/controls';
import { Intake } from './src/intake/Intake';
import type { Start } from './src/intake/model';
import React, { useCallback, useEffect, useState } from 'react';
import { Alert, ActivityIndicator, StyleSheet, View } from 'react-native';
import { SafeAreaProvider, SafeAreaView } from 'react-native-safe-area-context';
import { StatusBar } from 'expo-status-bar';

import { getToken, mobileApi, saveToken, setOnUnauthorized } from './src/api/client';
import { TabBar, type MobileTab } from './src/components/TabBar';
import { CatalogScreen } from './src/screens/CatalogScreen';
import { FilesScreen } from './src/screens/FilesScreen';
import { HistoryScreen } from './src/screens/HistoryScreen';
import { LoginScreen } from './src/screens/LoginScreen';
import { WorkspaceScreen } from './src/screens/WorkspaceScreen';
import { colors } from './src/theme/tokens';
import type { AttachmentItem, PriceItem, QuoteListItem, UserInfo } from './src/types';

export default function App() {
  const [classic, setClassic] = useState(false);
  const [session, setSession] = useState<Start | null>(null);
  const [epoch, setEpoch] = useState(0);
  const [checkingAuth, setCheckingAuth] = useState(true);
  const [user, setUser] = useState<UserInfo | null>(null);
  const [dirty, setDirty] = useState(false);
  function leave(action: () => void) {
    if (!dirty) {
      action();
      return;
    }
    Alert.alert('Rời báo giá?', 'Có thay đổi chưa lưu hoặc đang chờ máy chủ.', [
      { text: 'Ở lại', style: 'cancel' },
      {
        text: 'Rời đi',
        style: 'destructive',
        onPress: () => {
          setDirty(false);
          action();
        },
      },
    ]);
  }
  const [tab, setTab] = useState<MobileTab>('workspace');

  const [catalog, setCatalog] = useState<PriceItem[]>([]);
  const [quotes, setQuotes] = useState<QuoteListItem[]>([]);
  const [files, setFiles] = useState<AttachmentItem[]>([]);
  const [refreshing, setRefreshing] = useState(false);

  const handleLogout = useCallback(() => {
    void saveToken(null);
    setSession(null);
    setClassic(false);
    setEpoch((n) => n + 1);
    setUser(null);
    setCatalog([]);
    setQuotes([]);
    setFiles([]);
    setTab('workspace');
  }, []);

  useEffect(() => {
    setOnUnauthorized(handleLogout);
  }, [handleLogout]);

  const loadAll = useCallback(async () => {
    setRefreshing(true);
    try {
      const [cat, qList, fList] = await Promise.all([
        mobileApi.listCatalog().catch(() => [] as PriceItem[]),
        mobileApi.listQuotes().catch(() => [] as QuoteListItem[]),
        mobileApi.listAttachments().catch(() => [] as AttachmentItem[]),
      ]);
      setCatalog(cat);
      setQuotes(qList);
      setFiles(fList);
    } finally {
      setRefreshing(false);
    }
  }, []);

  useEffect(() => {
    const bootstrap = async () => {
      try {
        const token = await getToken();
        if (token) {
          const me = await mobileApi.getMe();
          setUser(me);
        }
      } catch {
        await saveToken(null);
      } finally {
        setCheckingAuth(false);
      }
    };
    void bootstrap();
  }, []);

  useEffect(() => {
    if (user) {
      void loadAll();
    }
  }, [user, loadAll]);

  if (checkingAuth) {
    return (
      <SafeAreaProvider>
        <View style={styles.splash}>
          <ActivityIndicator size="large" color={colors.accent} />
        </View>
      </SafeAreaProvider>
    );
  }

  if (!user) {
    return (
      <SafeAreaProvider>
        <StatusBar style="dark" />
        <LoginScreen onAuthenticated={setUser} />
      </SafeAreaProvider>
    );
  }

  return (
    <SafeAreaProvider>
      <StatusBar style="dark" />
      <SafeAreaView style={styles.shell} edges={['top', 'left', 'right']}>
        <View style={styles.body}>
          {tab === 'workspace' && !classic && (
            <>
              <Btn click={() => leave(handleLogout)}>Đăng xuất</Btn>
              {session && (
                <Btn
                  click={() =>
                    leave(() => {
                      setSession(null);
                      setEpoch((n) => n + 1);
                    })
                  }
                >
                  Tạo báo giá khác
                </Btn>
              )}
              <Intake
                onDirty={setDirty}
                userId={user.id}
                key={epoch}
                initial={session}
                onSaved={(s) => {
                  setSession(s);
                  void loadAll();
                }}
                onClassic={() => leave(() => setClassic(true))}
                isAdmin={user.role === 'admin'}
              />
            </>
          )}
          {tab === 'workspace' && classic && <Btn click={() => setClassic(false)}>Nhập nhiều nguồn</Btn>}
          {tab === 'workspace' && classic && (
            <WorkspaceScreen user={user} onLogout={handleLogout} onQuoteSaved={() => void loadAll()} />
          )}
          {tab === 'catalog' && (
            <CatalogScreen items={catalog} refreshing={refreshing} onRefresh={() => void loadAll()} />
          )}
          {tab === 'history' && (
            <HistoryScreen
              onIntake={(q) => {
                setSession({ id: q.id, version: q.version });
                setEpoch((n) => n + 1);
                setClassic(false);
                setTab('workspace');
              }}
              user={user}
              quotes={quotes}
              refreshing={refreshing}
              onRefresh={() => void loadAll()}
            />
          )}
          {tab === 'files' && (
            <FilesScreen files={files} refreshing={refreshing} onRefresh={() => void loadAll()} />
          )}
        </View>
        <TabBar
          active={tab}
          onChange={(next) => {
            if (tab === next) return;
            leave(() => {
              setTab(next);
              if (next === 'history') void loadAll();
            });
          }}
          isAdmin={user.role === 'admin'}
        />
      </SafeAreaView>
    </SafeAreaProvider>
  );
}

const styles = StyleSheet.create({
  splash: {
    flex: 1,
    backgroundColor: colors.canvas,
    alignItems: 'center',
    justifyContent: 'center',
  },
  shell: {
    flex: 1,
    backgroundColor: colors.canvas,
  },
  body: {
    flex: 1,
  },
});
