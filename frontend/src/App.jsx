import React, { useState, useEffect } from 'react';
import VulnerabilityTable from './components/VulnerabilityTable';
import {
  Shield, ShieldAlert, ShieldCheck, Zap, Loader2, AlertCircle,
  Upload, FileText, Download, PieChart, Activity, CheckCircle2
} from 'lucide-react';

function App() {
  const [results, setResults] = useState(null);
  const [activeTab, setActiveTab] = useState('true');
  const [isAnalyzing, setIsAnalyzing] = useState(false);
  const [isGenerating, setIsGenerating] = useState(false);
  const [error, setError] = useState(null);
  const [report, setReport] = useState(null);

  const [owaspFile, setOwaspFile] = useState(null);
  const [manifestFile, setManifestFile] = useState(null);

  const calculateStats = (data) => {
    if (!data) return null;
    const all = [...data.trueVulnerabilities, ...data.falsePositives];
    const total = all.length;
    const critical = all.filter(v => v.highestSeverity === 'CRITICAL').length;
    const high = all.filter(v => v.highestSeverity === 'HIGH').length;
    const medium = all.filter(v => v.highestSeverity === 'MEDIUM').length;
    const low = all.filter(v => v.highestSeverity === 'LOW').length;
    const fpRate = total > 0 ? ((data.falsePositives.length / total) * 100).toFixed(1) : 0;

    return { total, critical, high, medium, low, fpRate };
  };

  const handleAnalyze = async () => {
    if (!owaspFile) {
      setError("Please upload an OWASP report.");
      return;
    }

    setIsAnalyzing(true);
    setError(null);
    setReport(null);

    const formData = new FormData();
    formData.append('owaspReport', owaspFile);
    if (manifestFile) formData.append('dependencyManifest', manifestFile);

    try {
      const response = await fetch('http://localhost:5000/api/analyze', {
        method: 'POST',
        body: formData,
      });

      const data = await response.json();
      if (!response.ok) throw new Error(data.error || 'Analysis failed');

      setResults(data);
    } catch (err) {
      setError(err.message);
    } finally {
      setIsAnalyzing(false);
    }
  };

  const generateAIReport = async () => {
    if (!results) return;
    setIsGenerating(true);
    setError(null);

    try {
      const response = await fetch('http://localhost:5000/api/generate-report', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(results),
      });

      const data = await response.json();
      if (!response.ok) throw new Error(data.error || 'Report generation failed');

      setReport(data.report);
    } catch (err) {
      setError(err.message);
    } finally {
      setIsGenerating(false);
    }
  };

  const exportJSON = () => {
    const dataStr = "data:text/json;charset=utf-8," + encodeURIComponent(JSON.stringify(results, null, 2));
    const downloadAnchorNode = document.createElement('a');
    downloadAnchorNode.setAttribute("href", dataStr);
    downloadAnchorNode.setAttribute("download", "vuln_analysis.json");
    document.body.appendChild(downloadAnchorNode);
    downloadAnchorNode.click();
    downloadAnchorNode.remove();
  };

  const stats = calculateStats(results);

  return (
    <div className="container">
      <header className="header">
        <div>
          <h1>Vulnerability Analyzer</h1>
          <p style={{ color: 'var(--text-secondary)', fontSize: '0.9rem' }}>OWASP Report Analysis</p>
        </div>
        <div style={{ display: 'flex', gap: '1rem', alignItems: 'center' }}>
          <Activity size={24} color="var(--accent)" />
        </div>
      </header>

      <main>
        {!results ? (
          <div className="fade-in">
            <div className="upload-grid">
              <div
                className={`upload-zone ${owaspFile ? 'active' : ''}`}
                onClick={() => document.getElementById('owaspInput').click()}
              >
                <input id="owaspInput" type="file" style={{ display: 'none' }} onChange={(e) => setOwaspFile(e.target.files[0])} />
                <FileText size={40} style={{ marginBottom: '1rem', color: owaspFile ? 'var(--low)' : 'var(--text-secondary)' }} />
                <h3>OWASP Report</h3>
                <p>{owaspFile ? owaspFile.name : 'Drag & drop or click to upload (.html, .xml, .json)'}</p>
                {owaspFile && <CheckCircle2 size={20} color="var(--low)" style={{ marginTop: '1rem' }} />}
              </div>

              <div
                className={`upload-zone ${manifestFile ? 'active' : ''}`}
                onClick={() => document.getElementById('manifestInput').click()}
              >
                <input id="manifestInput" type="file" style={{ display: 'none' }} onChange={(e) => setManifestFile(e.target.files[0])} />
                <Upload size={40} style={{ marginBottom: '1rem', color: manifestFile ? 'var(--low)' : 'var(--text-secondary)' }} />
                <h3>Dependency Manifest</h3>
                <p>{manifestFile ? manifestFile.name : 'Upload package.json, pom.xml, etc. (Optional)'}</p>
                {manifestFile && <CheckCircle2 size={20} color="var(--low)" style={{ marginTop: '1rem' }} />}
              </div>
            </div>

            <div style={{ textAlign: 'center' }}>
              <button
                className="btn btn-primary"
                onClick={handleAnalyze}
                disabled={isAnalyzing || !owaspFile}
                style={{ width: '200px', display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '0.5rem', margin: '0 auto' }}
              >
                {isAnalyzing ? <Loader2 size={18} className="animate-spin" /> : <Zap size={18} />}
                {isAnalyzing ? 'Analyzing...' : 'Start Analysis'}
              </button>
              {error && <p style={{ color: 'var(--critical)', marginTop: '1rem', fontSize: '0.9rem' }}>{error}</p>}
            </div>
          </div>
        ) : (
          <div className="fade-in">
            <div className="stats-grid">
              <div className="glass-card stat-card">
                <span className="stat-value">{stats.total}</span>
                <span className="stat-label">Total Vulnerabilities</span>
              </div>
              <div className="glass-card stat-card" style={{ borderLeft: `4px solid var(--critical)` }}>
                <span className="stat-value" style={{ color: 'var(--critical)' }}>{stats.critical}</span>
                <span className="stat-label">Critical</span>
              </div>
              <div className="glass-card stat-card" style={{ borderLeft: `4px solid var(--high)` }}>
                <span className="stat-value" style={{ color: 'var(--high)' }}>{stats.high}</span>
                <span className="stat-label">High</span>
              </div>
              <div className="glass-card stat-card" style={{ borderLeft: `4px solid var(--medium)` }}>
                <span className="stat-value" style={{ color: 'var(--medium)' }}>{stats.medium}</span>
                <span className="stat-label">Medium</span>
              </div>
              <div className="glass-card stat-card">
                <span className="stat-value">{stats.fpRate}%</span>
                <span className="stat-label">False Positive Rate</span>
              </div>
            </div>

            <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '1.5rem', alignItems: 'center' }}>
              <div style={{ display: 'flex', gap: '1rem' }}>
                <button className={`btn ${activeTab === 'true' ? 'btn-primary' : 'btn-secondary'}`} onClick={() => setActiveTab('true')}>
                  True Vulnerabilities ({results.trueVulnerabilities.length})
                </button>
                <button className={`btn ${activeTab === 'false' ? 'btn-primary' : 'btn-secondary'}`} onClick={() => setActiveTab('false')}>
                  False Positives ({results.falsePositives.length})
                </button>
              </div>
              <div style={{ display: 'flex', gap: '0.5rem' }}>
                <button className="btn btn-secondary" onClick={exportJSON}>
                  <Download size={16} /> JSON Export
                </button>
                <button className="btn btn-primary" onClick={generateAIReport} disabled={isGenerating}>
                  {isGenerating ? <Loader2 size={16} className="animate-spin" /> : <Zap size={16} />}
                  Generate AI Report
                </button>
                <button className="btn btn-secondary" onClick={() => { setResults(null); setOwaspFile(null); setManifestFile(null); }}>
                  New Scan
                </button>
              </div>
            </div>

            <div className="glass-card">
              <VulnerabilityTable
                data={activeTab === 'true' ? results.trueVulnerabilities : results.falsePositives}
                type={activeTab}
              />
            </div>

            {report && (
              <div className="report-area fade-in">
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1.5rem' }}>
                  <h2 style={{ margin: 0 }}>AI Remediation Strategy</h2>
                  <ShieldCheck size={24} color="var(--low)" />
                </div>
                <div className="markdown-content" style={{ whiteSpace: 'pre-line' }}>
                  {report}
                </div>
              </div>
            )}
          </div>
        )}
      </main>

      <footer style={{ marginTop: '4rem', paddingBottom: '2rem', textAlign: 'center', color: 'var(--text-secondary)', fontSize: '0.8rem' }}>
        &copy; 2026 Vulnerability Analyzer • Built for EPICOR
      </footer>
    </div>
  );
}

export default App;
