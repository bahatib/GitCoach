"use client";

import React, { Suspense } from "react";
import { useSearchParams, useRouter } from "next/navigation";
import jsPDF from 'jspdf';

import {
  Shield,
  ShieldAlert,
  Eye,
  AlertTriangle,
  FileWarning,
  Lock,
  Terminal,
  RefreshCw,
  Download,
  Zap,
  AlertCircle,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";

// Loading component for Suspense fallback
function LoadingFallback() {
  return (
    <div className="min-h-screen w-full flex items-center justify-center bg-gray-900">
      <div className="max-w-md w-full px-6 py-8 rounded-lg bg-black/50 backdrop-blur-md border border-blue-500/30 shadow-lg shadow-blue-500/10">
        <div className="flex flex-col items-center justify-center space-y-6 text-center">
          <div className="relative w-24 h-24">
            <div className="absolute inset-0 rounded-full border-t-2 border-blue-500 animate-spin"></div>
            <div className="absolute inset-0 flex items-center justify-center">
              <Shield className="h-12 w-12 text-blue-400" />
            </div>
          </div>
          <h2 className="text-xl font-mono font-semibold text-white">
            Loading Security Data...
          </h2>
        </div>
      </div>
    </div>
  );
}

// Main component wrapped in Suspense
const SecurityDashboard = () => {
  return (
    <Suspense fallback={<LoadingFallback />}>
      <SecurityDashboardContent />
    </Suspense>
  );
};

// Content component that uses useSearchParams
const SecurityDashboardContent = () => {
  const [loading, setLoading] = React.useState(true);
  const [loadingProgress, setLoadingProgress] = React.useState(0);
  const [isGeneratingFixes, setIsGeneratingFixes] = React.useState(false);
  const [scanResults, setScanResults] = React.useState<any>(null);
  const [error, setError] = React.useState<string | null>(null);

  const searchParams = useSearchParams();
  const scanId = searchParams.get("scanId");
  const router = useRouter();

  const handleClick = () => {
    router.push("/");
  };

  // Function to fetch scan results from backend
  const fetchScanResults = async () => {
    setLoading(true);
    setLoadingProgress(0);
    setError(null);

    // Simulate progress updates during fetch
    const progressInterval = setInterval(() => {
      setLoadingProgress((prev) => {
        if (prev >= 95) {
          clearInterval(progressInterval);
          return 95;
        }
        return prev + Math.floor(Math.random() * 15);
      });
    }, 300);

    try {
      if (!scanId) {
        throw new Error("Scan ID not found");
      }

      const apiUrl = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:8000';
      const response = await fetch(
        `${apiUrl}/api/scan/${scanId}/status`
      );
      if (!response.ok) {
        throw new Error(`Error fetching scan results: ${response.status}`);
      }

      const data = await response.json();
      setScanResults(data);
      setLoadingProgress(100);

      // Small delay to show 100% before removing the loading screen
      setTimeout(() => {
        setLoading(false);
      }, 500);
    } catch (err) {
      console.error("Failed to fetch scan results:", err);
      setError(
        err instanceof Error ? err.message : "Failed to fetch scan results"
      );
      setLoading(false);
    } finally {
      clearInterval(progressInterval);
    }
  };

  // Fetch data on component mount
  React.useEffect(() => {
    if (scanId) {
      fetchScanResults();
    } else {
      setError("Scan ID not found");
      setLoading(false);
    }
  }, [scanId]);

  const handleGenerateFixes = async () => {
    if (!scanResults || !scanResults.vulnerabilities) return;
    setIsGeneratingFixes(true);
  
    try {
      const apiUrl = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:8000';
      const response = await fetch(`${apiUrl}/api/scan/generate-fixes`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({ scan_id: scanResults.scan_id }), // Payload
      });
  
      if (!response.ok) {
        throw new Error(`Error generating fixes: ${response.status}`);
      }
  
      const data = await response.json();
      console.log("Fixes generated:", data);
  
      // Update the scan results with the new recommendations
      setScanResults((prevResults: any) => ({
        ...prevResults,
        recommendations: data.recommendations,
      }));
    } catch (err) {
      console.error("Failed to generate fixes:", err);
    } finally {
      setIsGeneratingFixes(false);
    }
  };

  const handleRescan = () => {
    fetchScanResults();
  };

  console.log('ScanResults:', scanResults);

  // Calculate security score color
  const getScoreColor = (score: number) => {
    if (score >= 80) return "text-green-400";
    if (score >= 60) return "text-yellow-400";
    return "text-red-400";
  };

  const handleExportReport = () => {
    if (!scanResults) return;
  
    const doc = new jsPDF();
    const pageWidth = doc.internal.pageSize.getWidth();
    const margin = 10;
    const maxWidth = pageWidth - 2 * margin;
  
    let yPosition = 10;
  
    // Set font to a standard font that's available in jsPDF
    doc.setFont("helvetica");
    doc.setFontSize(12);
  
    // Header
    doc.setFontSize(16);
    doc.text(`Security Report - ${scanResults.scan_id}`, margin, yPosition);
    yPosition += 10;
  
    doc.setFontSize(12);
    doc.text(`Repository: ${scanResults.repoName}`, margin, yPosition);
    yPosition += 10;
    doc.text(`Security Score: ${scanResults.security_score}`, margin, yPosition);
    yPosition += 10;
    doc.text("Vulnerabilities:", margin, yPosition);
    yPosition += 10;
  
    // Vulnerabilities with text wrapping
    scanResults.vulnerabilities.forEach((v: { severity: any; file_path: any; line_number: any; description: any; }) => {
      const text = `${v.severity} - ${v.file_path}:${v.line_number} - ${v.description}`;
      const lines = doc.splitTextToSize(text, maxWidth);
      
      lines.forEach((line: string) => {
        if (yPosition > doc.internal.pageSize.getHeight() - margin) {
          doc.addPage();
          yPosition = margin;
        }
        doc.text(line, margin, yPosition);
        yPosition += 7;
      });
      yPosition += 3;
    });
  
    doc.save(`security-report-${scanResults.repoName || 'unknown'}.pdf`);
  };

  // Error state
  if (error) {
    return (
      <div className="min-h-screen w-full flex items-center justify-center bg-gray-900">
        <div className="max-w-md w-full px-6 py-8 rounded-lg bg-black/50 backdrop-blur-md border border-red-500/30 shadow-lg">
          <div className="flex flex-col items-center justify-center space-y-6 text-center">
            <AlertCircle className="h-16 w-16 text-red-400" />
            <h2 className="text-xl font-mono font-semibold text-white">
              Failed to Load Security Data
            </h2>
            <p className="text-red-300 font-mono text-sm">{error}</p>
            <Button
              onClick={fetchScanResults}
              className="bg-red-900/70 hover:bg-red-800 text-red-100 border border-red-700/50 font-mono"
            >
              <RefreshCw className="h-4 w-4 mr-2" />
              Retry
            </Button>
          </div>
        </div>
      </div>
    );
  }

  // Loading state
  if (loading) {
    return (
      <div className="min-h-screen w-full flex items-center justify-center bg-gray-900">
        <div className="max-w-md w-full px-6 py-8 rounded-lg bg-black/50 backdrop-blur-md border border-blue-500/30 shadow-lg shadow-blue-500/10">
          <div className="flex flex-col items-center justify-center space-y-6 text-center">
            <div className="relative w-24 h-24">
              <div className="absolute inset-0 rounded-full border-t-2 border-blue-500 animate-spin"></div>
              <div className="absolute inset-0 flex items-center justify-center">
                <Shield className="h-12 w-12 text-blue-400" />
              </div>
            </div>

            <h2 className="text-xl font-mono font-semibold text-white">
              Analyzing Repository Security
            </h2>

            <div className="w-full space-y-2">
              <div className="flex justify-between text-sm text-blue-300">
                <span>0%</span>
                <span>{loadingProgress}%</span>
                <span>100%</span>
              </div>
              <div className="w-full bg-gray-800 rounded-full h-2 overflow-hidden">
                <div
                  className="h-full bg-gradient-to-r from-blue-500 to-cyan-400 rounded-full"
                  style={{ width: `${loadingProgress}%` }}
                ></div>
              </div>
            </div>

            <div className="text-sm text-blue-300 font-mono">
              {loadingProgress < 30 &&
                "[STATUS] Scanning repository structure..."}
              {loadingProgress >= 30 &&
                loadingProgress < 60 &&
                "[STATUS] Identifying potential vulnerabilities..."}
              {loadingProgress >= 60 &&
                loadingProgress < 90 &&
                "[STATUS] Analyzing security patterns..."}
              {loadingProgress >= 90 && "[STATUS] Preparing security report..."}
            </div>

            <div className="flex space-x-3 pt-2">
              <div className="h-2 w-2 rounded-full bg-blue-500 animate-pulse"></div>
              <div className="h-2 w-2 rounded-full bg-cyan-400 animate-pulse"></div>
              <div className="h-2 w-2 rounded-full bg-blue-500 animate-pulse"></div>
            </div>
          </div>
        </div>
      </div>
    );
  }

  // Make sure we have data before rendering the main UI
  if (!scanResults) {
    return null;
  }

  return (
    <div className="min-h-screen w-full bg-gray-900">
      <div className="max-w-6xl mx-auto py-12 px-4 sm:px-6">
        {/* Header */}
        <div className="text-center mb-10">
          <div className="inline-block bg-black/40 backdrop-blur-sm p-3 rounded-lg border border-blue-500/30 mb-6">
            <div
              className="flex items-center justify-center gap-3"
              onClick={handleClick}
            >
              <Shield className="h-8 w-8 text-blue-400 cursor-pointer" />
              <h1 className="text-3xl font-mono font-bold text-white cursor-pointer">
                COACH
              </h1>
            </div>
          </div>
          <div className="flex flex-col sm:flex-row items-center justify-center gap-x-6 gap-y-2 text-blue-300 font-mono mb-8">
            <div className="flex items-center gap-2">
              <Terminal className="h-4 w-4" />
              <span>{scanResults.repoName || "Repository Name"}</span>
            </div>
            <div className="hidden sm:block h-1 w-1 rounded-full bg-blue-500"></div>
            <div className="flex items-center gap-2">
              <AlertCircle className="h-4 w-4" />
              <span>Scan ID: {scanResults.scan_id?.substring(0, 8)}...</span>
            </div>
          </div>

          <div className="flex flex-wrap justify-center gap-3">
            <Button
              onClick={handleRescan}
              className="bg-gray-900 hover:bg-gray-800 text-gray-100 border border-gray-700 font-mono flex items-center gap-2"
            >
              <RefreshCw className="h-4 w-4" />
              Rescan
            </Button>
            <Button 
            onClick={handleExportReport}
            className="bg-gray-900 hover:bg-gray-800 text-gray-100 border border-gray-700 font-mono flex items-center gap-2">
              <Download className="h-4 w-4" />
              Export Report
            </Button>
            <Button
              onClick={handleGenerateFixes}
              disabled={isGeneratingFixes}
              className="bg-blue-900/70 hover:bg-blue-800 text-blue-100 border border-blue-700/50 font-mono flex items-center gap-2"
            >
              {isGeneratingFixes ? (
                <>
                  <div className="h-4 w-4 border-2 border-blue-300 border-t-transparent rounded-full animate-spin"></div>
                  Generating Fixes...
                </>
              ) : (
                <>
                  <Zap className="h-4 w-4" />
                  Generate AI Fixes
                </>
              )}
            </Button>
          </div>
        </div>

        {/* Security Score */}
        <div className="mb-10">
          <div className="bg-black/40 backdrop-blur-sm rounded-xl border border-blue-500/30 p-8 text-center max-w-md mx-auto hover:shadow-lg hover:shadow-blue-500/10 transition-all">
            <h2 className="text-white font-mono text-xl mb-6">
              SECURITY SCORE
            </h2>

            <div className="relative w-48 h-48 mx-auto mb-4">
              <div className="absolute inset-0 rounded-full border-8 border-gray-800"></div>
              <div
                className="absolute inset-0 rounded-full border-8 border-transparent border-t-green-500 border-r-green-400"
                style={{
                  transform: `rotate(${scanResults.security_score * 3.6}deg)`,
                  transition: "transform 1s ease-out",
                }}
              ></div>
              <div className="absolute inset-0 flex items-center justify-center flex-col">
                <div
                  className={`text-5xl font-mono font-bold ${getScoreColor(
                    scanResults.security_score
                  )}`}
                >
                  {scanResults.security_score}
                </div>
                <div className="text-blue-400 font-mono text-sm">/100</div>
              </div>
            </div>

            <div className="w-full grid grid-cols-3 gap-2 pt-4 border-t border-blue-500/20">
              <div className="text-center">
                <div className="text-sm text-gray-400 font-mono">HIGH</div>
                <div className="text-xl font-mono text-red-500">
                  {scanResults.severities?.HIGH || 0}
                </div>
              </div>
              <div className="text-center">
                <div className="text-sm text-gray-400 font-mono">MEDIUM</div>
                <div className="text-xl font-mono text-yellow-500">
                  {scanResults.severities?.MEDIUM || 0}
                </div>
              </div>
              <div className="text-center">
                <div className="text-sm text-gray-400 font-mono">LOW</div>
                <div className="text-xl font-mono text-blue-500">
                  {scanResults.severities?.LOW || 0}
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* Recommendations */}
        <div className="bg-black/40 backdrop-blur-sm rounded-xl border border-blue-500/30 p-6 mb-10 hover:shadow-lg hover:shadow-blue-500/10 transition-all">
          <h2 className="text-white font-mono text-xl mb-6 text-center">
            RECOMMENDATIONS
          </h2>

          <div className="bg-gradient-to-br from-black/60 to-blue-950/30 rounded-lg border border-blue-500/30 p-6">
            <ul className="space-y-3">
              {scanResults.recommendations?.map(
                (rec: string, index: number) => (
                  <li key={index} className="flex items-start gap-3">
                    <div className="h-6 w-6 rounded-full bg-blue-900/50 flex items-center justify-center flex-shrink-0 mt-0.5">
                      <span className="text-blue-400 text-xs font-mono">
                        {index + 1}
                      </span>
                    </div>
                    <span className="text-blue-200 font-mono">{rec}</span>
                  </li>
                )
              )}
              {(!scanResults.recommendations ||
                scanResults.recommendations.length === 0) && (
                <li className="flex items-start gap-3">
                  <div className="h-6 w-6 rounded-full bg-green-900/50 flex items-center justify-center flex-shrink-0 mt-0.5">
                    <span className="text-green-400 text-xs font-mono">✓</span>
                  </div>
                  <span className="text-green-200 font-mono">
                    No recommendations needed at this time
                  </span>
                </li>
              )}
            </ul>
          </div>
        </div>

        {/* Vulnerabilities Table */}
        <div className="bg-black/40 backdrop-blur-sm rounded-xl border border-blue-500/30 overflow-hidden">
          <div className="p-6 border-b border-blue-500/20">
            <h2 className="text-white font-mono text-xl text-center">
              SECURITY VULNERABILITIES
            </h2>
          </div>

          <Tabs defaultValue="all" className="w-full">
            <div className="flex justify-center px-6 pt-4">
              <TabsList className="bg-gray-900 border border-blue-500/20">
                <TabsTrigger
                  value="all"
                  className="data-[state=active]:bg-blue-900/70 data-[state=active]:text-blue-200 font-mono"
                >
                  ALL ({scanResults.vulnerabilities?.length || 0})
                </TabsTrigger>
                <TabsTrigger
                  value="high"
                  className="data-[state=active]:bg-red-900/70 data-[state=active]:text-red-200 font-mono"
                >
                  HIGH ({scanResults.severities?.HIGH || 0})
                </TabsTrigger>
                <TabsTrigger
                  value="medium"
                  className="data-[state=active]:bg-yellow-900/70 data-[state=active]:text-yellow-200 font-mono"
                >
                  MEDIUM ({scanResults.severities?.MEDIUM || 0})
                </TabsTrigger>
                <TabsTrigger
                  value="low"
                  className="data-[state=active]:bg-blue-900/70 data-[state=active]:text-blue-200 font-mono"
                >
                  LOW ({scanResults.severities?.LOW || 0})
                </TabsTrigger>
              </TabsList>
            </div>

            <TabsContent value="all" className="p-4">
              <VulnerabilityTable
                vulnerabilities={scanResults.vulnerabilities || []}
              />
            </TabsContent>

            <TabsContent value="high" className="p-4">
              <VulnerabilityTable
                vulnerabilities={(scanResults.vulnerabilities || []).filter(
                  (v: { severity: string }) => v.severity === "HIGH"
                )}
              />
            </TabsContent>

            <TabsContent value="medium" className="p-4">
              <VulnerabilityTable
                vulnerabilities={(scanResults.vulnerabilities || []).filter(
                  (v: { severity: string }) => v.severity === "MEDIUM"
                )}
              />
            </TabsContent>

            <TabsContent value="low" className="p-4">
              <VulnerabilityTable
                vulnerabilities={(scanResults.vulnerabilities || []).filter(
                  (v: { severity: string }) => v.severity === "LOW"
                )}
              />
            </TabsContent>
          </Tabs>
        </div>
      </div>
    </div>
  );
};

// Vulnerability table component
function VulnerabilityTable({ vulnerabilities }: { vulnerabilities: any[] }) {
  function getSeverityData(severity: string) {
    switch (severity) {
      case "HIGH":
        return {
          color: "text-red-400",
          bgColor: "bg-red-900/30",
          borderColor: "border-red-500/30",
          icon: <ShieldAlert className="h-4 w-4 text-red-400" />,
          label: "HIGH",
        };
      case "MEDIUM":
        return {
          color: "text-yellow-400",
          bgColor: "bg-yellow-900/30",
          borderColor: "border-yellow-500/30",
          icon: <AlertTriangle className="h-4 w-4 text-yellow-400" />,
          label: "MEDIUM",
        };
      case "LOW":
        return {
          color: "text-blue-400",
          bgColor: "bg-blue-900/30",
          borderColor: "border-blue-500/30",
          icon: <Eye className="h-4 w-4 text-blue-400" />,
          label: "LOW",
        };
      default:
        return {
          color: "text-gray-400",
          bgColor: "bg-gray-900/30",
          borderColor: "border-gray-500/30",
          icon: <AlertCircle className="h-4 w-4 text-gray-400" />,
          label: "UNKNOWN",
        };
    }
  }

  if (vulnerabilities.length === 0) {
    return (
      <div className="flex flex-col items-center justify-center py-12 text-center">
        <div className="w-16 h-16 rounded-full bg-green-900/30 border border-green-500/30 flex items-center justify-center mb-4">
          <Lock className="h-8 w-8 text-green-400" />
        </div>
        <h3 className="text-xl font-mono font-medium mb-2 text-green-400">
          SECURE
        </h3>
        <p className="text-green-300/70 max-w-md">
          No security vulnerabilities detected in this category
        </p>
      </div>
    );
  }

  // Mobile card view for small screens
  const renderMobileView = () => {
    return (
      <div className="space-y-4">
        {vulnerabilities.map((vuln, index) => {
          const severityData = getSeverityData(vuln.severity);

          return (
            <div
              key={index}
              className="bg-gray-900/30 border border-blue-500/20 rounded-lg p-4"
            >
              <div className="flex justify-between items-center mb-3">
                <div
                  className={`inline-flex items-center px-2 py-1 rounded ${severityData.bgColor} ${severityData.borderColor} border gap-1`}
                >
                  {severityData.icon}
                  <span className={`text-xs font-mono ${severityData.color}`}>
                    {severityData.label}
                  </span>
                </div>

                <div className="bg-blue-900/20 border border-blue-500/30 rounded px-2 py-1">
                  <span className="text-xs font-mono text-blue-400">
                    {vuln.tool || "scanner"}
                  </span>
                </div>
              </div>

              <div className="mb-2 flex items-center gap-2">
                <FileWarning className="h-4 w-4 text-gray-400 flex-shrink-0" />
                <span className="font-mono text-sm truncate text-gray-300">
                  {vuln.file_path}
                </span>
                <span className="font-mono text-xs bg-gray-800 px-2 py-1 rounded">
                  Line {vuln.line_number}
                </span>
              </div>

              <div className="mb-2">
                <span className="font-mono text-sm text-white">
                  {vuln.description}
                </span>
              </div>

              {vuln.code && (
                <div className="mb-3 bg-gray-950 p-2 rounded font-mono text-xs overflow-x-auto">
                  <code className="text-gray-300">{vuln.code}</code>
                </div>
              )}

              <div className="mb-3">
                <span className="text-xs text-gray-400">{vuln.impact}</span>
              </div>

              <Button
                size="sm"
                className="w-full h-8 bg-gray-800 hover:bg-gray-700 text-blue-300 border border-blue-500/20 font-mono text-xs"
              >
                View Fix
              </Button>
            </div>
          );
        })}
      </div>
    );
  };

  // Desktop table view for larger screens
  const renderDesktopView = () => {
    return (
      <div className="overflow-x-auto">
        <table className="w-full border-collapse">
          <thead>
            <tr className="bg-gray-900/70 text-xs uppercase font-mono">
              <th className="px-4 py-3 text-left text-white">Severity</th>
              <th className="px-4 py-3 text-left text-white">File Location</th>
              <th className="px-4 py-3 text-left text-white">Line</th>
              <th className="px-4 py-3 text-left text-white">Vulnerability</th>
              <th className="px-4 py-3 text-left text-white">Code</th>
              <th className="px-4 py-3 text-left text-white">Impact</th>
              <th className="px-4 py-3 text-left text-white">Scanner</th>
              <th className="px-4 py-3 text-left text-white">Actions</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-blue-900/30">
            {vulnerabilities.map((vuln, index) => {
              const severityData = getSeverityData(vuln.severity);

              return (
                <tr
                  key={index}
                  className="hover:bg-blue-900/10 transition-colors text-gray-300"
                >
                  <td className="px-4 py-3">
                    <div
                      className={`inline-flex items-center px-2 py-1 rounded ${severityData.bgColor} ${severityData.borderColor} border gap-1`}
                    >
                      {severityData.icon}
                      <span
                        className={`text-xs font-mono ${severityData.color}`}
                      >
                        {severityData.label}
                      </span>
                    </div>
                  </td>
                  <td className="px-4 py-3">
                    <div className="flex items-center gap-2">
                      <FileWarning className="h-4 w-4 text-gray-400" />
                      <span
                        className="font-mono text-sm max-w-xs truncate"
                        title={vuln.file_path}
                      >
                        {vuln.file_path}
                      </span>
                    </div>
                  </td>
                  <td className="px-4 py-3">
                    <span className="font-mono text-sm bg-gray-800 px-2 py-1 rounded">
                      {vuln.line_number}
                    </span>
                  </td>
                  <td className="px-4 py-3 max-w-xs">
                    <span className="font-mono text-sm">
                      {vuln.description}
                    </span>
                  </td>
                  <td className="px-4 py-3 max-w-xs">
                    {vuln.code && (
                      <div className="bg-gray-950 p-2 rounded font-mono text-xs overflow-x-auto max-w-xs">
                        <code className="text-gray-300">{vuln.code}</code>
                      </div>
                    )}
                  </td>
                  <td className="px-4 py-3 text-gray-400 max-w-xs">
                    <span className="text-xs">{vuln.impact}</span>
                  </td>
                  <td className="px-4 py-3">
                    <div className="bg-blue-900/20 border border-blue-500/30 rounded px-2 py-1">
                      <span className="text-xs font-mono text-blue-400">
                        {vuln.tool || "scanner"}
                      </span>
                    </div>
                  </td>
                  <td className="px-4 py-3">
                    <Button
                      size="sm"
                      className="h-8 bg-gray-800 hover:bg-gray-700 text-blue-300 border border-blue-500/20 font-mono text-xs"
                    >
                      View Fix
                    </Button>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    );
  };

  return (
    <>
      {/* Mobile view - visible on small screens only */}
      <div className="md:hidden">{renderMobileView()}</div>

      {/* Desktop view - visible on medium screens and up */}
      <div className="hidden md:block">{renderDesktopView()}</div>
    </>
  );
}

export default SecurityDashboard;
