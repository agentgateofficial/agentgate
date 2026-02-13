import Head from 'next/head';
import { Dashboard } from '../components/Dashboard';

export default function Home() {
  return (
    <>
      <Head>
        <title>AgentGate Dashboard - AI Agent Approval Protocol</title>
        <meta name="description" content="Approve AI agent actions on Solana" />
        <meta name="viewport" content="width=device-width, initial-scale=1" />
        <link rel="icon" href="/favicon.ico" />
      </Head>
      <Dashboard />
    </>
  );
}
