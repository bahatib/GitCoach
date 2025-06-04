import bandit
from safety import safety
from typing import Dict, List
import os
import subprocess
import json

class SecurityScanner:
    async def scan_repository(self, repo_info: Dict) -> Dict:
        vulnerabilities = []
        recommendations = []
        repo_path = repo_info["path"]
        
        # Detect repository language
        languages = self._detect_languages(repo_path)
        
        # Run appropriate scanners based on detected languages
        for lang in languages:
            if lang == "python":
                # Python specific scans
                bandit_results = self._run_bandit_scan(repo_path)
                vulnerabilities.extend(self._parse_bandit_results(bandit_results))
                
                if os.path.exists(os.path.join(repo_path, "requirements.txt")):
                    safety_results = self._run_safety_check(repo_path)
                    vulnerabilities.extend(self._parse_safety_results(safety_results))
            
            elif lang == "javascript" or lang == "typescript":
                # JavaScript/TypeScript scans
                npm_audit_results = self._run_npm_audit(repo_path)
                vulnerabilities.extend(self._parse_npm_audit_results(npm_audit_results))
                
                snyk_results = self._run_snyk_scan(repo_path)
                vulnerabilities.extend(self._parse_snyk_results(snyk_results))
            
            elif lang == "php":
                # PHP scans
                composer_audit_results = self._run_composer_audit(repo_path)
                vulnerabilities.extend(self._parse_composer_audit_results(composer_audit_results))
                
                phpcs_results = self._run_phpcs_security_audit(repo_path)
                vulnerabilities.extend(self._parse_phpcs_results(phpcs_results))
            
            elif lang == "ruby":
                # Ruby scans
                brakeman_results = self._run_brakeman(repo_path)
                vulnerabilities.extend(self._parse_brakeman_results(brakeman_results))
                
                bundle_audit_results = self._run_bundle_audit(repo_path)
                vulnerabilities.extend(self._parse_bundle_audit_results(bundle_audit_results))
            
            elif lang == "go":
                # Go scans
                gosec_results = self._run_gosec(repo_path)
                vulnerabilities.extend(self._parse_gosec_results(gosec_results))
                
                govulncheck_results = self._run_govulncheck(repo_path)
                vulnerabilities.extend(self._parse_govulncheck_results(govulncheck_results))
            
            elif lang == "java":
                # Java scans
                spotbugs_results = self._run_spotbugs(repo_path)
                vulnerabilities.extend(self._parse_spotbugs_results(spotbugs_results))
                
                owasp_dependency_check_results = self._run_owasp_dependency_check(repo_path)
                vulnerabilities.extend(self._parse_owasp_dependency_check_results(owasp_dependency_check_results))
            
            elif lang == "c" or lang == "cpp":
                # C/C++ scans
                cppcheck_results = self._run_cppcheck(repo_path)
                vulnerabilities.extend(self._parse_cppcheck_results(cppcheck_results))
                
                clang_analyzer_results = self._run_clang_analyzer(repo_path)
                vulnerabilities.extend(self._parse_clang_analyzer_results(clang_analyzer_results))
        
        # Calculate security score
        security_score = self._calculate_security_score(vulnerabilities)
        
        # Generate recommendations
        recommendations = self._generate_recommendations(vulnerabilities)
        
        return {
            "security_score": security_score,
            "vulnerabilities": vulnerabilities,
            "recommendations": recommendations,
            "languages_detected": languages
        }

    def _detect_languages(self, repo_path: str) -> List[str]:
        """Detect programming languages in the repository"""
        languages = []
        
        # Check for language-specific files
        if os.path.exists(os.path.join(repo_path, "requirements.txt")):
            languages.append("python")
        
        if os.path.exists(os.path.join(repo_path, "package.json")):
            languages.append("javascript")
            if os.path.exists(os.path.join(repo_path, "tsconfig.json")):
                languages.append("typescript")
        
        if os.path.exists(os.path.join(repo_path, "composer.json")):
            languages.append("php")
        
        if os.path.exists(os.path.join(repo_path, "Gemfile")):
            languages.append("ruby")
        
        if os.path.exists(os.path.join(repo_path, "go.mod")):
            languages.append("go")
        
        if os.path.exists(os.path.join(repo_path, "pom.xml")):
            languages.append("java")
        
        # Check for C/C++ files
        cpp_files = self._find_files(repo_path, [".c", ".cpp", ".h", ".hpp"])
        if cpp_files:
            languages.append("c")
            languages.append("cpp")
        
        return list(set(languages))  # Remove duplicates

    def _find_files(self, directory: str, extensions: List[str]) -> List[str]:
        """Find files with specific extensions in directory"""
        found_files = []
        for root, _, files in os.walk(directory):
            for file in files:
                if any(file.endswith(ext) for ext in extensions):
                    found_files.append(os.path.join(root, file))
        return found_files

    def _run_bandit_scan(self, repo_path: str) -> Dict:
        try:
            result = subprocess.run(
                ["bandit", "-r", "-f", "json", repo_path],
                capture_output=True,
                text=True
            )
            return json.loads(result.stdout)
        except Exception as e:
            print(f"Error running Bandit scan: {str(e)}")
            return {"results": []}

    def _parse_bandit_results(self, results: Dict) -> List[Dict]:
        vulnerabilities = []
        for result in results.get("results", []):
            vulnerabilities.append({
                "tool": "bandit",
                "severity": result.get("issue_severity", "unknown"),
                "file_path": result.get("filename", "unknown"),
                "line_number": result.get("line_number", 0),
                "description": result.get("issue_text", ""),
                "code": result.get("code", "")
            })
        return vulnerabilities

    def _run_safety_check(self, repo_path: str) -> List:
        try:
            result = subprocess.run(
                ["safety", "check", "-r", os.path.join(repo_path, "requirements.txt")],
                capture_output=True,
                text=True
            )
            return result.stdout.splitlines()
        except Exception as e:
            print(f"Error running Safety check: {str(e)}")
            return []

    def _parse_safety_results(self, results: List[str]) -> List[Dict]:
        vulnerabilities = []
        for line in results:
            if "|" in line:
                parts = line.split("|")
                if len(parts) >= 4:
                    vulnerabilities.append({
                        "tool": "safety",
                        "severity": "high" if "CRITICAL" in parts[2] or "HIGH" in parts[2] else "medium",
                        "file_path": "requirements.txt",
                        "line_number": 0,
                        "description": f"Vulnerable package: {parts[1].strip()} - {parts[3].strip()}",
                        "code": parts[0].strip()
                    })
        return vulnerabilities

    def _calculate_security_score(self, vulnerabilities: List) -> float:
        if not vulnerabilities:
            return 1.0
        
        severity_weights = {
            "CRITICAL": 0.0,
            "HIGH": 0.2,
            "MEDIUM": 0.4,
            "LOW": 0.6,
            "unknown": 0.5
        }
        
        total_weight = 0
        for vuln in vulnerabilities:
            total_weight += severity_weights.get(vuln["severity"].upper(), 0.5)
        
        return max(0.0, min(1.0, 1.0 - (total_weight / len(vulnerabilities))))

    def _generate_recommendations(self, vulnerabilities: List) -> List[str]:
        recommendations = []
        for vuln in vulnerabilities:
            if vuln["tool"] == "bandit":
                recommendations.append(f"Fix {vuln['severity']} severity issue in {vuln['file_path']}: {vuln['description']}")
            elif vuln["tool"] == "safety":
                recommendations.append(f"Update vulnerable package {vuln['code']} to a secure version")
        return recommendations

    def _run_npm_audit(self, repo_path: str) -> Dict:
        try:
            result = subprocess.run(
                ["npm", "audit", "--json"],
                cwd=repo_path,
                capture_output=True,
                text=True
            )
            return json.loads(result.stdout)
        except Exception as e:
            print(f"Error running npm audit: {str(e)}")
            return {}

    def _parse_npm_audit_results(self, results: Dict) -> List[Dict]:
        # Implement npm audit results parsing
        return []

    def _run_snyk_scan(self, repo_path: str) -> Dict:
        try:
            result = subprocess.run(
                ["snyk", "test", "--json"],
                cwd=repo_path,
                capture_output=True,
                text=True
            )
            return json.loads(result.stdout)
        except Exception as e:
            print(f"Error running Snyk scan: {str(e)}")
            return {}

    def _parse_snyk_results(self, results: Dict) -> List[Dict]:
        # Implement Snyk results parsing
        return []

    def _run_composer_audit(self, repo_path: str) -> Dict:
        return {}

    def _parse_composer_audit_results(self, results: Dict) -> List[Dict]:
        return []

    def _run_phpcs_security_audit(self, repo_path: str) -> Dict:
        return {}

    def _parse_phpcs_results(self, results: Dict) -> List[Dict]:
        return []

    def _run_brakeman(self, repo_path: str) -> Dict:
        return {}

    def _parse_brakeman_results(self, results: Dict) -> List[Dict]:
        return []

    def _run_bundle_audit(self, repo_path: str) -> Dict:
        return {}

    def _parse_bundle_audit_results(self, results: Dict) -> List[Dict]:
        return []

    def _run_gosec(self, repo_path: str) -> Dict:
        return {}

    def _parse_gosec_results(self, results: Dict) -> List[Dict]:
        return []

    def _run_govulncheck(self, repo_path: str) -> Dict:
        return {}

    def _parse_govulncheck_results(self, results: Dict) -> List[Dict]:
        return []

    def _run_spotbugs(self, repo_path: str) -> Dict:
        return {}

    def _parse_spotbugs_results(self, results: Dict) -> List[Dict]:
        return []

    def _run_owasp_dependency_check(self, repo_path: str) -> Dict:
        return {}

    def _parse_owasp_dependency_check_results(self, results: Dict) -> List[Dict]:
        return []

    def _run_cppcheck(self, repo_path: str) -> Dict:
        return {}

    def _parse_cppcheck_results(self, results: Dict) -> List[Dict]:
        return []

    def _run_clang_analyzer(self, repo_path: str) -> Dict:
        return {}

    def _parse_clang_analyzer_results(self, results: Dict) -> List[Dict]:
        return [] 