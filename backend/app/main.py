from fastapi import FastAPI, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from app.api import scan, health, ai_fix
from app.core.config import settings
from .schemas import ScanRequest, ScanResponse, ScanStatus
from .services.github_service import GithubService
from .services.security_scanner import SecurityScanner

app = FastAPI(
    title="Security Scanner API",
    description="API for scanning GitHub repositories for security vulnerabilities",
    version="1.0.0"
)

# Configure CORS
app.add_middleware(
    CORSMiddleware,
    allow_origins=settings.CORS_ORIGINS,
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# Include routers
app.include_router(scan.router, prefix="/api/v1", tags=["scan"])
app.include_router(health.router, prefix="/api/v1", tags=["health"])
app.include_router(ai_fix.router, prefix="/api/v1", tags=["ai-fix"])

@app.post("/api/scan", response_model=ScanResponse)
async def scan_repository(request: ScanRequest):
    try:
        # Initialize services
        github_service = GithubService()
        security_scanner = SecurityScanner()

        # Extract repo information
        repo_info = await github_service.get_repo_info(request.repo_url)
        
        # Perform security scan
        scan_results = await security_scanner.scan_repository(repo_info)
        
        return ScanResponse(
            status=ScanStatus.COMPLETED,
            security_score=scan_results.get("security_score"),
            vulnerabilities=scan_results.get("vulnerabilities"),
            recommendations=scan_results.get("recommendations")
        )
    except Exception as e:
        raise HTTPException(status_code=400, detail=str(e))

@app.get("/api/scan/{scan_id}/status")
async def get_scan_status(scan_id: str):
    # Implement scan status checking logic
    pass 