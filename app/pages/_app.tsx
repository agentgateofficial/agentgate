import type { AppProps } from 'next/app';
import { SolanaProvider } from '../components/SolanaProvider';
import '../styles/globals.css';

export default function App({ Component, pageProps }: AppProps) {
  return (
    <div className="dark">
      <SolanaProvider>
        <Component {...pageProps} />
      </SolanaProvider>
    </div>
  );
}
