import { useEffect, useMemo, useRef, useState } from 'react';
import {
  ActivityIndicator,
  BackHandler,
  Image,
  Pressable,
  StatusBar,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { SafeAreaProvider, SafeAreaView } from 'react-native-safe-area-context';
import { WebView } from 'react-native-webview';
import Constants from 'expo-constants';
import { allowsNavigation, isSameOrigin, resolveServerUrl } from './src/server';

function Soulink() {
  const web = useRef<WebView>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [attempt, setAttempt] = useState(0);
  const [canGoBack, setCanGoBack] = useState(false);
  const [webCanGoBack, setWebCanGoBack] = useState(false);
  const connection = useMemo(() => {
    try {
      return {
        url: resolveServerUrl(
          Constants.expoConfig?.extra?.soulinkUrl,
          Constants.expoConfig?.hostUri,
        ),
        error: '',
      };
    } catch (e) {
      return {
        url: '',
        error:
          e instanceof Error ? e.message : 'No pudimos conectar con SOULINK.',
      };
    }
  }, []);

  useEffect(() => {
    const handler = BackHandler.addEventListener('hardwareBackPress', () => {
      if (canGoBack && !error) {
        web.current?.injectJavaScript(
          "window.dispatchEvent(new Event('soulink-native-back')); true;",
        );
        return true;
      }
      if (webCanGoBack && !error) {
        web.current?.goBack();
        return true;
      }
      return false;
    });
    return () => handler.remove();
  }, [canGoBack, webCanGoBack, error]);
  useEffect(() => {
    if (!loading || error || !connection.url) return;
    const timeout = setTimeout(() => {
      setLoading(false);
      setError(
        'La conexión está tardando. Comprueba tu internet y que SOULINK siga abierto en la computadora.',
      );
    }, 30000);
    return () => clearTimeout(timeout);
  }, [loading, error, connection.url, attempt]);

  const documentUrl = useMemo(() => {
    if (!connection.url) return '';
    const url = new URL(connection.url);
    url.searchParams.set('soulink-version', '1.0.1');
    url.searchParams.set('soulink-refresh', Date.now().toString());
    return url.toString();
  }, [connection.url, attempt]);
  const failure = connection.error || error;
  function retry() {
    setError('');
    setLoading(true);
    setCanGoBack(false);
    setWebCanGoBack(false);
    setAttempt((value) => value + 1);
  }
  return (
    <SafeAreaView
      style={styles.container}
      edges={['top', 'bottom', 'left', 'right']}
    >
      <StatusBar barStyle="dark-content" />
      {!!connection.url && (
        <WebView
          key={attempt}
          ref={web}
          source={{ uri: documentUrl }}
          style={styles.web}
          containerStyle={styles.container}
          javaScriptEnabled
          domStorageEnabled
          cacheEnabled={false}
          cacheMode="LOAD_NO_CACHE"
          incognito={false}
          setSupportMultipleWindows={false}
          allowsBackForwardNavigationGestures
          allowsInlineMediaPlayback
          bounces={false}
          overScrollMode="never"
          textZoom={100}
          originWhitelist={['http://*', 'https://*', 'about:blank']}
          onShouldStartLoadWithRequest={(request) =>
            allowsNavigation(request.url, connection.url)
          }
          onLoadStart={() => setLoading(true)}
          onLoadEnd={() => setLoading(false)}
          onError={() => {
            setLoading(false);
            setError(
              'No pudimos abrir SOULINK. Revisa la conexión con tu computadora y vuelve a intentar.',
            );
          }}
          onHttpError={(event) => {
            const requestUrl = event.nativeEvent.url;
            if (
              isSameOrigin(requestUrl, connection.url) &&
              new URL(requestUrl).pathname === '/'
            ) {
              setLoading(false);
              setError(
                'SOULINK no está respondiendo. Reinicia el iniciador de Expo Go en la computadora.',
              );
            }
          }}
          onNavigationStateChange={(state) => setWebCanGoBack(state.canGoBack)}
          onMessage={(event) => {
            if (!isSameOrigin(event.nativeEvent.url, connection.url)) return;
            try {
              const message = JSON.parse(event.nativeEvent.data);
              if (
                message.type === 'soulink-navigation' &&
                typeof message.canGoBack === 'boolean'
              )
                setCanGoBack(message.canGoBack);
            } catch {}
          }}
        />
      )}
      {(loading || !!failure) && (
        <View style={styles.cover} accessibilityLiveRegion="polite">
          <Image source={require('./assets/icon.png')} style={styles.icon} />
          <Text style={styles.title}>
            {failure ? 'Vamos a reconectar.' : 'Un ratito para aprender.'}
          </Text>
          <Text style={styles.description}>
            {failure || 'Estamos abriendo tu espacio.'}
          </Text>
          {failure ? (
            <>
              <Text style={styles.help}>
                Abre Iniciar-SOULINK-Expo-Go.cmd y conecta el teléfono al Wi-Fi
                del mismo router.
              </Text>
              {!connection.error && (
                <Pressable
                  style={styles.button}
                  onPress={retry}
                  accessibilityRole="button"
                >
                  <Text style={styles.buttonText}>Volver a intentar</Text>
                </Pressable>
              )}
            </>
          ) : (
            <ActivityIndicator
              size="small"
              color="#2864b4"
              style={styles.spinner}
            />
          )}
        </View>
      )}
    </SafeAreaView>
  );
}
export default function App() {
  return (
    <SafeAreaProvider>
      <Soulink />
    </SafeAreaProvider>
  );
}
const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#f5f8fc' },
  web: { flex: 1, backgroundColor: '#f5f8fc' },
  cover: {
    position: 'absolute',
    top: 0,
    right: 0,
    bottom: 0,
    left: 0,
    backgroundColor: '#f5f8fc',
    justifyContent: 'center',
    alignItems: 'center',
    padding: 32,
  },
  icon: { width: 72, height: 72, borderRadius: 22, marginBottom: 28 },
  title: {
    color: '#23364c',
    fontSize: 28,
    lineHeight: 34,
    fontWeight: '600',
    textAlign: 'center',
    marginBottom: 14,
  },
  description: {
    color: '#65758a',
    fontSize: 15,
    lineHeight: 24,
    textAlign: 'center',
  },
  help: {
    color: '#65758a',
    fontSize: 13,
    lineHeight: 21,
    textAlign: 'center',
    marginTop: 18,
  },
  button: {
    backgroundColor: '#2864b4',
    paddingHorizontal: 26,
    paddingVertical: 16,
    borderRadius: 16,
    marginTop: 26,
    minHeight: 50,
  },
  buttonText: { color: '#fff', fontSize: 15, fontWeight: '600' },
  spinner: { marginTop: 24 },
});
