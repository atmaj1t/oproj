import React, { useCallback, useState } from 'react';
import { Upload, FileText, X, AlertCircle, CheckCircle2 } from 'lucide-react';

const UploadZone = ({ onUploadSuccess }) => {
    const [file, setFile] = useState(null);
    const [isDragging, setIsDragging] = useState(false);
    const [isLoading, setIsLoading] = useState(false);
    const [error, setError] = useState(null);

    const handleDragOver = (e) => {
        e.preventDefault();
        setIsDragging(true);
    };

    const handleDragLeave = () => {
        setIsDragging(false);
    };

    const handleDrop = (e) => {
        e.preventDefault();
        setIsDragging(false);
        const droppedFile = e.dataTransfer.files[0];
        if (droppedFile && droppedFile.name.endsWith('.html')) {
            setFile(droppedFile);
            setError(null);
        } else {
            setError('Please upload a valid HTML file.');
        }
    };

    const handleFileChange = (e) => {
        const selectedFile = e.target.files[0];
        if (selectedFile && selectedFile.name.endsWith('.html')) {
            setFile(selectedFile);
            setError(null);
        } else {
            setError('Please upload a valid HTML file.');
        }
    };

    const handleUpload = async () => {
        if (!file) return;

        setIsLoading(true);
        setError(null);

        const formData = new FormData();
        formData.append('report', file);

        try {
            const response = await fetch('http://localhost:5000/api/upload', {
                method: 'POST',
                body: formData,
            });

            const data = await response.json();

            if (!response.ok) {
                throw new Error(data.error || 'Upload failed');
            }

            onUploadSuccess(data);
        } catch (err) {
            setError(err.message);
        } finally {
            setIsLoading(false);
        }
    };

    return (
        <div className="glass-card" style={{ marginBottom: '2rem' }}>
            <div
                className={`upload-area ${isDragging ? 'dragging' : ''}`}
                onDragOver={handleDragOver}
                onDragLeave={handleDragLeave}
                onDrop={handleDrop}
                style={{
                    border: '2px dashed rgba(255, 255, 255, 0.1)',
                    borderRadius: '12px',
                    padding: '3rem',
                    textAlign: 'center',
                    cursor: 'pointer',
                    background: isDragging ? 'rgba(255, 255, 255, 0.05)' : 'transparent',
                    transition: 'all 0.3s ease'
                }}
                onClick={() => document.getElementById('fileInput').click()}
            >
                <input
                    id="fileInput"
                    type="file"
                    accept=".html"
                    style={{ display: 'none' }}
                    onChange={handleFileChange}
                />

                {file ? (
                    <div className="file-info" style={{ display: 'flex', flexDirection: 'column', alignItems: 'center' }}>
                        <FileText size={48} color="var(--accent-primary)" style={{ marginBottom: '1rem' }} />
                        <span style={{ fontWeight: '500' }}>{file.name}</span>
                        <button
                            className="btn btn-primary"
                            onClick={(e) => { e.stopPropagation(); handleUpload(); }}
                            disabled={isLoading}
                            style={{ marginTop: '1.5rem' }}
                        >
                            {isLoading ? 'Processing...' : 'Analyze Report'}
                        </button>
                    </div>
                ) : (
                    <div>
                        <Upload size={48} color="var(--text-secondary)" style={{ marginBottom: '1rem' }} />
                        <p style={{ color: 'var(--text-secondary)' }}>
                            Drag & Drop your OWASP report here or <span style={{ color: 'var(--accent-primary)' }}>browse</span>
                        </p>
                        <p style={{ fontSize: '0.8rem', color: 'rgba(255, 255, 255, 0.3)', marginTop: '0.5rem' }}>
                            Only .html files are supported
                        </p>
                    </div>
                )}
            </div>

            {error && (
                <div style={{ marginTop: '1rem', display: 'flex', alignItems: 'center', gap: '0.5rem', color: 'var(--vulnerable-red)', fontSize: '0.9rem' }}>
                    <AlertCircle size={16} />
                    <span>{error}</span>
                </div>
            )}
        </div>
    );
};

export default UploadZone;
