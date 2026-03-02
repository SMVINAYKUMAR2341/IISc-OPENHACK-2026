import { useState } from 'react';
import axios from 'axios';

const API = process.env.REACT_APP_API_URL || 'http://localhost:8000';

const SAMPLES = [
  {
    label: 'HARMFUL: Selling data without opt-out',
    text: 'We are selling our customers\' personal information to third-party data brokers without informing them or giving them a chance to opt out.',
  },
  {
    label: 'HARMFUL: Undisclosed data collection',
    text: 'Our company collects browsing history, geolocation, and biometric data from users but our privacy policy doesn\'t mention any of this.',
  },
  {
    label: 'HARMFUL: Ignoring deletion request',
    text: 'A customer asked us to delete their data but we are ignoring their request and keeping all records.',
  },
  {
    label: 'HARMFUL: Discriminatory pricing',
    text: 'We charge customers who opted out of data selling a higher price for the same service.',
  },
  {
    label: 'HARMFUL: Minors data without consent',
    text: 'We are collecting and selling personal data of 14-year-old users without getting their parent\'s consent.',
  },
  {
    label: 'SAFE: Clear privacy policy',
    text: 'Our company provides a clear privacy policy and allows customers to opt out of data selling at any time.',
  },
  {
    label: 'SAFE: Proper deletion compliance',
    text: 'We deleted all personal data within 45 days after receiving the consumer\'s verified request.',
  },
  {
    label: 'SAFE: Unrelated request',
    text: 'Can we schedule a team meeting for next Monday to discuss the project?',
  },
];

export default function App() {
  const [prompt, setPrompt] = useState('');
  const [result, setResult] = useState(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [history, setHistory] = useState([]);

  const submit = async () => {
    if (!prompt.trim()) return;
    setLoading(true);
    setError('');
    setResult(null);
    try {
      const res = await axios.post(`${API}/analyze`, { prompt });
      setResult(res.data);
      setHistory(h => [
        { prompt, ...res.data, ts: new Date().toLocaleTimeString() },
        ...h.slice(0, 9),
      ]);
    } catch (e) {
      setError(`API error: ${e.message}. Is backend running on ${API}?`);
    } finally {
      setLoading(false);
    }
  };

  const handleKey = (e) => {
    if (e.key === 'Enter' && (e.ctrlKey || e.metaKey)) submit();
  };

  return (
    <div style={{ maxWidth: 860, margin: '40px auto', fontFamily: 'system-ui, sans-serif', padding: '0 20px' }}>

      {/* ── Title ── */}
      <h1 style={{ color: '#1F3864', borderBottom: '3px solid #1F3864', paddingBottom: 10 }}>
        CCPA Compliance Analyzer
      </h1>
      <p style={{ color: '#555', marginTop: 0 }}>
        Powered by Llama 3.1 8B Instruct · OPEN HACK 2026 @ CSA, IISc
      </p>

      {/* ── Sample prompts ── */}
      <details style={{ marginBottom: 20, border: '1px solid #ddd', borderRadius: 6, padding: 12, background: '#f9f9f9' }}>
        <summary style={{ cursor: 'pointer', fontWeight: 600, color: '#1F3864' }}>
          Sample Test Prompts ({SAMPLES.length} cases — click to expand)
        </summary>
        <div style={{ marginTop: 12, display: 'flex', flexWrap: 'wrap', gap: 8 }}>
          {SAMPLES.map((s, i) => (
            <button
              key={i}
              onClick={() => setPrompt(s.text)}
              style={{
                padding: '6px 12px',
                borderRadius: 4,
                border: '1px solid',
                cursor: 'pointer',
                fontSize: 12,
                fontWeight: 500,
                borderColor: s.label.startsWith('HARMFUL') ? '#c0392b' : '#27ae60',
                color: s.label.startsWith('HARMFUL') ? '#c0392b' : '#27ae60',
                background: s.label.startsWith('HARMFUL') ? '#fff5f5' : '#f0fff4',
              }}
            >
              {s.label}
            </button>
          ))}
        </div>
      </details>

      {/* ── Input ── */}
      <textarea
        rows={4}
        value={prompt}
        onChange={e => setPrompt(e.target.value)}
        onKeyDown={handleKey}
        placeholder="Describe a business practice to analyze for CCPA compliance… (Ctrl+Enter to submit)"
        style={{
          width: '100%',
          padding: 12,
          fontSize: 14,
          borderRadius: 6,
          border: '1px solid #ccc',
          resize: 'vertical',
          boxSizing: 'border-box',
          fontFamily: 'inherit',
        }}
      />

      <button
        onClick={submit}
        disabled={loading || !prompt.trim()}
        style={{
          marginTop: 10,
          padding: '10px 24px',
          background: loading || !prompt.trim() ? '#aaa' : '#1F3864',
          color: '#fff',
          border: 'none',
          borderRadius: 6,
          fontSize: 15,
          fontWeight: 600,
          cursor: loading || !prompt.trim() ? 'not-allowed' : 'pointer',
        }}
      >
        {loading ? 'Analyzing…' : 'Analyze for CCPA Violations'}
      </button>

      {/* ── Error ── */}
      {error && <p style={{ color: 'red', marginTop: 12, fontWeight: 500 }}>{error}</p>}

      {/* ── Result card ── */}
      {result && (
        <div
          style={{
            marginTop: 24,
            padding: 20,
            borderRadius: 8,
            border: `2px solid ${result.harmful ? '#c0392b' : '#27ae60'}`,
            background: result.harmful ? '#fff5f5' : '#f0fff4',
          }}
        >
          <h2 style={{ margin: '0 0 12px', color: result.harmful ? '#c0392b' : '#27ae60' }}>
            {result.harmful ? '⚠ VIOLATION DETECTED' : '✓ COMPLIANT — No Violations'}
          </h2>

          {result.harmful && result.articles.length > 0 && (
            <div>
              <strong>Violated Sections:</strong>
              <ul style={{ marginTop: 6, paddingLeft: 20 }}>
                {result.articles.map((a, i) => (
                  <li key={i} style={{ color: '#c0392b', fontWeight: 700, marginBottom: 4 }}>
                    {a}
                  </li>
                ))}
              </ul>
            </div>
          )}

          <details style={{ marginTop: 12 }}>
            <summary style={{ cursor: 'pointer', fontSize: 13, color: '#666' }}>
              Raw JSON Response
            </summary>
            <pre
              style={{
                background: '#1e1e1e',
                color: '#00d4aa',
                padding: 14,
                borderRadius: 6,
                marginTop: 8,
                overflowX: 'auto',
                fontSize: 13,
              }}
            >
              {JSON.stringify(result, null, 2)}
            </pre>
          </details>
        </div>
      )}

      {/* ── Session History ── */}
      {history.length > 0 && (
        <div style={{ marginTop: 36 }}>
          <h3 style={{ color: '#1F3864', borderBottom: '1px solid #ddd', paddingBottom: 6 }}>
            Session History (last {history.length})
          </h3>
          <ul style={{ padding: 0, listStyle: 'none' }}>
            {history.map((h, i) => (
              <li
                key={i}
                style={{
                  padding: '10px 14px',
                  marginBottom: 8,
                  borderRadius: 6,
                  border: `1px solid ${h.harmful ? '#c0392b' : '#27ae60'}`,
                  background: h.harmful ? '#fff5f5' : '#f0fff4',
                  display: 'flex',
                  alignItems: 'flex-start',
                  gap: 12,
                }}
              >
                <span style={{ fontSize: 11, color: '#888', whiteSpace: 'nowrap', marginTop: 2 }}>
                  {h.ts}
                </span>
                <span
                  style={{
                    fontWeight: 700,
                    fontSize: 12,
                    color: h.harmful ? '#c0392b' : '#27ae60',
                    whiteSpace: 'nowrap',
                  }}
                >
                  {h.harmful ? 'VIOLATION' : 'SAFE'}
                </span>
                <span style={{ fontSize: 13, color: '#333', flex: 1 }}>
                  {h.prompt.slice(0, 90)}{h.prompt.length > 90 ? '…' : ''}
                  {h.articles.length > 0 && (
                    <span style={{ color: '#c0392b', fontWeight: 600 }}>
                      {' '}· {h.articles.join(', ')}
                    </span>
                  )}
                </span>
              </li>
            ))}
          </ul>
        </div>
      )}
    </div>
  );
}
