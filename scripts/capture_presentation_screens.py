import os
import sys
from pathlib import Path
from playwright.sync_api import sync_playwright

BASE_DIR = Path(__file__).resolve().parent.parent
SCREENS_DIR = BASE_DIR / "Forensix_ai_design_system"
OUTPUT_DIR = BASE_DIR / "docs" / "presentation_screens"
OUTPUT_DIR.mkdir(parents=True, exist_ok=True)

CHROME_PATH = r"C:\Program Files\Google\Chrome\Application\chrome.exe"
if not os.path.exists(CHROME_PATH):
    CHROME_PATH = r"C:\Program Files (x86)\Microsoft\Edge\Application\msedge.exe"

TARGETS = [
    ("login_forensix_ai_v2", "login.png"),
    ("mfa_verification", "mfa_verification.png"),
    ("first_time_setup", "first_time_setup.png"),
    ("main_dashboard", "main_dashboard.png"),
    ("cases", "cases.png"),
    ("create_case", "create_case.png"),
    ("case_workspace_case_2026_0012", "case_workspace.png"),
    ("add_evidence", "add_evidence.png"),
    ("evidence_detail_evd_0012", "evidence_detail.png"),
    ("suspicious_review_queue", "suspicious_review_queue.png"),
    ("forensic_timeline_reconstruction", "timeline_reconstruction.png"),
    ("anti_forensics_detection", "anti_forensics.png"),
    ("evidence_graph", "evidence_graph.png"),
    ("cloud_sources", "cloud_sources.png"),
    ("findings", "findings.png"),
    ("forensic_report_builder", "report_builder.png"),
    ("system_status", "system_status.png"),
    ("notifications", "notifications.png"),
]

def main():
    print(f"Starting screen capture using browser at: {CHROME_PATH}")
    with sync_playwright() as p:
        browser = p.chromium.launch(executable_path=CHROME_PATH, headless=True)
        page = browser.new_page(viewport={"width": 1600, "height": 950})
        
        for folder_name, out_filename in TARGETS:
            html_path = SCREENS_DIR / folder_name / "code.html"
            out_path = OUTPUT_DIR / out_filename
            if not html_path.exists():
                print(f"Skipping {folder_name} (file not found: {html_path})")
                continue
                
            file_url = html_path.as_uri()
            try:
                page.goto(file_url, wait_until="load", timeout=15000)
                # Give Tailwind/fonts a brief moment to render cleanly
                page.wait_for_timeout(800)
                page.screenshot(path=str(out_path), full_page=False)
                print(f"[OK] Captured: {out_filename} ({out_path.stat().st_size // 1024} KB)")
            except Exception as e:
                print(f"[ERR] Failed {folder_name}: {e}")
                
        browser.close()
    print("Capture complete! All screens stored in:", OUTPUT_DIR)

if __name__ == "__main__":
    main()
