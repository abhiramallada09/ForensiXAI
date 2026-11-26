import os
import sys
import time
import subprocess
from pathlib import Path
from playwright.sync_api import sync_playwright

BASE_DIR = Path(__file__).resolve().parent.parent
RECORDINGS_DIR = BASE_DIR / "docs" / "recordings"
OUTPUT_DIR = BASE_DIR / "docs"
RECORDINGS_DIR.mkdir(parents=True, exist_ok=True)

CHROME_PATH = r"C:\Program Files\Google\Chrome\Application\chrome.exe"
if not os.path.exists(CHROME_PATH):
    CHROME_PATH = r"C:\Program Files (x86)\Microsoft\Edge\Application\msedge.exe"

SAMPLE_EVIDENCE_JSON = str(BASE_DIR / "data" / "test_samples" / "cloudtrail_s3_tampering_audit.json")
SAMPLE_EVIDENCE_RAW = str(BASE_DIR / "data" / "test_samples" / "volatile_memory_segment.raw")

def record_workflow():
    print(f"[*] Starting ForensiX AI end-to-end workflow video recording...")
    print(f"[*] Recording directory: {RECORDINGS_DIR}")
    
    with sync_playwright() as p:
        browser = p.chromium.launch(
            executable_path=CHROME_PATH,
            headless=True,
            args=["--no-sandbox", "--disable-gpu", "--disable-dev-shm-usage"]
        )
        
        context = browser.new_context(
            viewport={"width": 1600, "height": 900},
            record_video_dir=str(RECORDINGS_DIR),
            record_video_size={"width": 1600, "height": 900}
        )
        
        page = context.new_page()
        page.set_default_timeout(20000)

        # ---------------------------------------------------------------------
        # SCENE 1: Login & Investigator Authentication
        # ---------------------------------------------------------------------
        print("[1/14] Navigating to Login Page...")
        page.goto("http://localhost:5173/login", wait_until="networkidle")
        page.wait_for_timeout(1500)
        
        # Fill credentials
        try:
            page.fill('input[type="text"], input[name="username"]', "abhiram")
            page.wait_for_timeout(400)
            page.fill('input[type="password"]', "Password123!")
            page.wait_for_timeout(600)
            page.click('button[type="submit"]')
            page.wait_for_timeout(2000)
        except Exception as e:
            print(f"Login action note: {e}")

        # ---------------------------------------------------------------------
        # SCENE 2: Executive Command Center (Dashboard)
        # ---------------------------------------------------------------------
        print("[2/14] Displaying Main Operations Dashboard...")
        page.goto("http://localhost:5173/", wait_until="networkidle")
        page.wait_for_timeout(1800)
        # Gentle scroll down to show metrics and threat vectors
        page.evaluate("window.scrollBy({ top: 400, behavior: 'smooth' })")
        page.wait_for_timeout(1400)
        page.evaluate("window.scrollBy({ top: -400, behavior: 'smooth' })")
        page.wait_for_timeout(1000)

        # ---------------------------------------------------------------------
        # SCENE 3: Create Forensic Case Docket
        # ---------------------------------------------------------------------
        print("[3/14] Navigating to Case Creation Docket...")
        page.goto("http://localhost:5173/cases/new", wait_until="networkidle")
        page.wait_for_timeout(1200)

        case_id = f"CAS-2026-{int(time.time()) % 10000:04d}"
        try:
            # Case ID
            inputs = page.query_selector_all('input[type="text"]')
            if len(inputs) >= 1:
                inputs[0].fill(case_id)
                page.wait_for_timeout(300)
            
            # Case Name / Title
            if len(inputs) >= 2:
                inputs[1].fill("Project Aegis: Cloud IaaS Volatile Memory & S3 Tampering")
                page.wait_for_timeout(400)
                
            # Description
            textarea = page.query_selector('textarea')
            if textarea:
                textarea.fill("Authorized forensic investigation of suspected fileless malware execution on enterprise AWS EC2 memory image and correlated S3 bucket tampering.")
                page.wait_for_timeout(500)
                
            # Organization
            if len(inputs) >= 3:
                inputs[2].fill("Apex Cyber Forensics Lab")
                page.wait_for_timeout(300)
                
            # Investigator
            if len(inputs) >= 4:
                inputs[3].fill("A. Abhiram (Lead Examiner)")
                page.wait_for_timeout(300)

            # Submit
            submit_btn = page.query_selector('button[type="submit"]')
            if submit_btn:
                submit_btn.click()
                page.wait_for_timeout(2500)
        except Exception as e:
            print(f"Case creation note: {e}")

        # ---------------------------------------------------------------------
        # SCENE 4: Case Workspace & Evidence Intake
        # ---------------------------------------------------------------------
        print("[4/14] Navigating to Add Evidence...")
        page.goto("http://localhost:5173/add-evidence", wait_until="networkidle")
        page.wait_for_timeout(1500)

        try:
            # Select Cloud Audit or Memory category
            category_btns = page.query_selector_all('button')
            for b in category_btns:
                txt = b.inner_text().strip()
                if "Cloud Audit" in txt or "Memory" in txt:
                    b.click()
                    page.wait_for_timeout(400)
                    break
            
            # Select target case if dropdown exists
            select_el = page.query_selector('select')
            if select_el:
                select_el.select_option(index=0)
                page.wait_for_timeout(300)
                
            # Upload file
            file_input = page.query_selector('input[type="file"]')
            if file_input and os.path.exists(SAMPLE_EVIDENCE_JSON):
                file_input.set_input_files(SAMPLE_EVIDENCE_JSON)
                page.wait_for_timeout(1000)
                
            # Custodian attribution notes
            notes_input = page.query_selector('input[placeholder*="acquisition"], textarea')
            if notes_input:
                notes_input.fill("Acquired via AWS CloudTrail API v1.08; SHA-256 pre-validated.")
                page.wait_for_timeout(400)

            # Submit upload
            upload_submit = page.query_selector('button[type="submit"]')
            if upload_submit:
                upload_submit.click()
                page.wait_for_timeout(3000)
        except Exception as e:
            print(f"Evidence upload note: {e}")

        # ---------------------------------------------------------------------
        # SCENE 5: Evidence Detail Page & Hex Viewer
        # ---------------------------------------------------------------------
        print("[5/14] Navigating to Evidence Details & Hex Inspection...")
        page.goto("http://localhost:5173/evidence", wait_until="networkidle")
        page.wait_for_timeout(1200)
        
        # Click first evidence item if present
        first_ev = page.query_selector('table tbody tr, a[href*="/evidence/"]')
        if first_ev:
            first_ev.click()
            page.wait_for_timeout(2000)
        else:
            page.wait_for_timeout(1000)
            
        page.evaluate("window.scrollBy({ top: 350, behavior: 'smooth' })")
        page.wait_for_timeout(1200)
        page.evaluate("window.scrollBy({ top: -350, behavior: 'smooth' })")
        page.wait_for_timeout(800)

        # ---------------------------------------------------------------------
        # SCENE 6: Suspicious Review Queue & AI Triage
        # ---------------------------------------------------------------------
        print("[6/14] Navigating to Suspicious Review Queue...")
        page.goto("http://localhost:5173/suspicious", wait_until="networkidle")
        page.wait_for_timeout(2000)
        
        # Scroll through the queue
        page.evaluate("window.scrollBy({ top: 300, behavior: 'smooth' })")
        page.wait_for_timeout(1200)
        page.evaluate("window.scrollBy({ top: -300, behavior: 'smooth' })")
        page.wait_for_timeout(800)

        # ---------------------------------------------------------------------
        # SCENE 7: Forensic Timeline & DL Timestamp Reconstruction
        # ---------------------------------------------------------------------
        print("[7/14] Navigating to Timeline Reconstruction...")
        page.goto("http://localhost:5173/timeline", wait_until="networkidle")
        page.wait_for_timeout(2200)
        page.evaluate("window.scrollBy({ top: 350, behavior: 'smooth' })")
        page.wait_for_timeout(1400)
        page.evaluate("window.scrollBy({ top: -350, behavior: 'smooth' })")
        page.wait_for_timeout(800)

        # ---------------------------------------------------------------------
        # SCENE 8: Anti-Forensics & Timestomping Detection
        # ---------------------------------------------------------------------
        print("[8/14] Navigating to Anti-Forensics Detection...")
        page.goto("http://localhost:5173/anti-forensics", wait_until="networkidle")
        page.wait_for_timeout(2200)

        # ---------------------------------------------------------------------
        # SCENE 9: Multi-Tier Topological Evidence Graph
        # ---------------------------------------------------------------------
        print("[9/14] Navigating to Evidence Provenance Graph...")
        page.goto("http://localhost:5173/evidence-graph", wait_until="networkidle")
        page.wait_for_timeout(2500)
        
        # Click on a graph filter if available
        filter_btn = page.query_selector('button:has-text("Processes"), button:has-text("Cloud")')
        if filter_btn:
            filter_btn.click()
            page.wait_for_timeout(1000)

        # ---------------------------------------------------------------------
        # SCENE 10: Legal Findings Docket
        # ---------------------------------------------------------------------
        print("[10/14] Navigating to Findings...")
        page.goto("http://localhost:5173/findings", wait_until="networkidle")
        page.wait_for_timeout(2000)

        # ---------------------------------------------------------------------
        # SCENE 11: ISO/IEC 27037 Forensic Report Builder
        # ---------------------------------------------------------------------
        print("[11/14] Navigating to Forensic Report Builder...")
        page.goto("http://localhost:5173/reports", wait_until="networkidle")
        page.wait_for_timeout(2000)
        
        # Trigger report generation
        gen_btn = page.query_selector('button:has-text("Generate"), button:has-text("Build Report")')
        if gen_btn:
            gen_btn.click()
            page.wait_for_timeout(2200)

        # ---------------------------------------------------------------------
        # SCENE 12: Cloud Sources & Connectors
        # ---------------------------------------------------------------------
        print("[12/14] Navigating to Cloud Sources...")
        page.goto("http://localhost:5173/cloud-investigation", wait_until="networkidle")
        page.wait_for_timeout(2000)

        # ---------------------------------------------------------------------
        # SCENE 13: Laboratory System Diagnostics
        # ---------------------------------------------------------------------
        print("[13/14] Navigating to System Diagnostics...")
        page.goto("http://localhost:5173/system-status", wait_until="networkidle")
        page.wait_for_timeout(2000)

        # ---------------------------------------------------------------------
        # SCENE 14: Settings & Live MongoDB Atlas Status
        # ---------------------------------------------------------------------
        print("[14/14] Navigating to Settings & MongoDB Atlas Status...")
        page.goto("http://localhost:5173/settings", wait_until="networkidle")
        page.wait_for_timeout(1500)
        
        # Click MongoDB Tab
        mongo_tab = page.query_selector('button:has-text("MongoDB"), button:has-text("Database")')
        if mongo_tab:
            mongo_tab.click()
            page.wait_for_timeout(2000)
            
            # Click Test Connection button
            test_btn = page.query_selector('button:has-text("Test Connection")')
            if test_btn:
                test_btn.click()
                page.wait_for_timeout(1800)
                
        # Switch to Security Tab briefly
        sec_tab = page.query_selector('button:has-text("Security")')
        if sec_tab:
            sec_tab.click()
            page.wait_for_timeout(1500)

        page.wait_for_timeout(1000)
        print("[*] Workflow walkthrough completed! Closing browser and finalizing video...")
        
        # Close page and context to ensure video file is completely written
        page.close()
        context.close()
        browser.close()

    # Find the recorded video
    recorded_files = list(RECORDINGS_DIR.glob("*.webm"))
    if not recorded_files:
        print("[!] No recorded video file found in recordings directory!")
        return None
        
    latest_webm = max(recorded_files, key=lambda f: f.stat().st_mtime)
    print(f"[*] Raw WebM video saved: {latest_webm} ({latest_webm.stat().st_size // 1024} KB)")

    # Standardize final deliverable paths
    final_webm = OUTPUT_DIR / "ForensiX_AI_Workflow_Demo.webm"
    final_mp4 = OUTPUT_DIR / "ForensiX_AI_Workflow_Demo.mp4"

    # Copy / rename latest webm to final_webm
    import shutil
    shutil.copy2(latest_webm, final_webm)
    print(f"[OK] WebM deliverable exported: {final_webm}")

    # Convert to MP4 using bundled imageio-ffmpeg
    try:
        import imageio_ffmpeg
        ffmpeg_exe = imageio_ffmpeg.get_ffmpeg_exe()
        print(f"[*] Converting to MP4 using ffmpeg: {ffmpeg_exe}")
        
        cmd = [
            ffmpeg_exe,
            "-y",
            "-i", str(latest_webm),
            "-c:v", "libx264",
            "-preset", "fast",
            "-crf", "22",
            "-pix_fmt", "yuv420p",
            str(final_mp4)
        ]
        res = subprocess.run(cmd, stdout=subprocess.PIPE, stderr=subprocess.PIPE, text=True)
        if res.returncode == 0 and final_mp4.exists():
            print(f"[OK] MP4 deliverable exported: {final_mp4} ({final_mp4.stat().st_size // 1024} KB)")
        else:
            print(f"[!] FFMPEG conversion note: {res.stderr[:300]}")
    except Exception as e:
        print(f"[!] MP4 conversion exception: {e}")

    return {
        "webm": str(final_webm),
        "mp4": str(final_mp4) if final_mp4.exists() else None,
    }

if __name__ == "__main__":
    record_workflow()
