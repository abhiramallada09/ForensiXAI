import os
import sys
import asyncio
import subprocess
from pathlib import Path
import imageio_ffmpeg
import edge_tts

BASE_DIR = Path(__file__).resolve().parent.parent
DOCS_DIR = BASE_DIR / "docs"
TEMP_DIR = DOCS_DIR / "temp_audio"
TEMP_DIR.mkdir(parents=True, exist_ok=True)

INPUT_VIDEO = DOCS_DIR / "ForensiX_AI_Workflow_Demo.mp4"
OUTPUT_MP4 = DOCS_DIR / "ForensiX_AI_Workflow_Demo_Narrated.mp4"
OUTPUT_WEBM = DOCS_DIR / "ForensiX_AI_Workflow_Demo_Narrated.webm"
SRT_FILE = DOCS_DIR / "ForensiX_AI_Workflow_Demo.srt"
VTT_FILE = DOCS_DIR / "ForensiX_AI_Workflow_Demo.vtt"

VOICE = "en-US-ChristopherNeural"  # Professional, authoritative DFIR senior examiner voice

# 14 Synchronized Scenes matching the 78.8s recorded video
SCENES = [
    {
        "id": 1,
        "start": "00:00:00,200",
        "end": "00:00:05,800",
        "start_ms": 200,
        "end_ms": 5800,
        "subtitle": "Welcome to ForensiX AI. We authenticate with NIST-compliant credentials as Lead Examiner.",
        "narration": "Welcome to ForensiX AI. We begin by authenticating with NIST-compliant credentials as Lead Examiner.",
    },
    {
        "id": 2,
        "start": "00:00:06,200",
        "end": "00:00:12,800",
        "start_ms": 6200,
        "end_ms": 12800,
        "subtitle": "The Executive Dashboard tracks active cases, evidence volume, and real-time threat vectors.",
        "narration": "On the central operations dashboard, we monitor active cases, evidence volume, and threat vectors across volatile memory and cloud workloads.",
    },
    {
        "id": 3,
        "start": "00:00:13,200",
        "end": "00:00:20,800",
        "start_ms": 13200,
        "end_ms": 20800,
        "subtitle": "Registering Case CAS-2026-0012: Project Aegis for Cloud IaaS & Volatile Memory Analysis.",
        "narration": "To start an investigation, we initialize case docket CAS-2026-0012, setting critical priority to establish the legal chain of custody.",
    },
    {
        "id": 4,
        "start": "00:00:21,200",
        "end": "00:00:28,800",
        "start_ms": 21200,
        "end_ms": 28800,
        "subtitle": "Evidence Intake: Importing artifacts and validating pre-flight SHA-256 checksums.",
        "narration": "Next, we navigate to Evidence Intake, attach our acquired volatile artifacts, and compute SHA-256 hashes for write-blocked preservation.",
    },
    {
        "id": 5,
        "start": "00:00:29,200",
        "end": "00:00:35,800",
        "start_ms": 29200,
        "end_ms": 35800,
        "subtitle": "Deep Memory Forensics: Volatility 3 kernel parsing and interactive byte-level hex viewer.",
        "narration": "In Evidence Detail, our Volatility 3 engine inspects memory structures and VAD trees, paired with an interactive byte-level hex viewer.",
    },
    {
        "id": 6,
        "start": "00:00:36,200",
        "end": "00:00:41,800",
        "start_ms": 36200,
        "end_ms": 41800,
        "subtitle": "Suspicious Review Queue: AI and heuristic scoring of anomalous memory injections.",
        "narration": "The Suspicious Queue scores anomalous processes and unlinked DLLs, allowing examiners to promote threats into formal findings.",
    },
    {
        "id": 7,
        "start": "00:00:42,200",
        "end": "00:00:48,800",
        "start_ms": 42200,
        "end_ms": 48800,
        "subtitle": "Timeline Reconstruction: Cross-source synchronization & deep learning timestomp detection.",
        "narration": "The Timeline synchronizes memory, filesystem, and cloud logs, using deep learning models to detect and reconstruct timestomped MFT records.",
    },
    {
        "id": 8,
        "start": "00:00:49,200",
        "end": "00:00:53,800",
        "start_ms": 49200,
        "end_ms": 53800,
        "subtitle": "Anti-Forensics Engine: Identifying event log clearing, API unhooking, and packed malware.",
        "narration": "Our Anti-Forensics engine detects adversarial evasion, identifying event log clearing, memory unhooking, and packed payload entropy.",
    },
    {
        "id": 9,
        "start": "00:00:54,200",
        "end": "00:00:59,800",
        "start_ms": 54200,
        "end_ms": 59800,
        "subtitle": "Evidence Provenance Graph: Visualizing the complete multi-tier attack chain to cloud storage.",
        "narration": "The Evidence Graph renders an interactive topological map, tracing the attack from compromised IAM credentials to cloud storage exfiltration.",
    },
    {
        "id": 10,
        "start": "00:01:00,200",
        "end": "00:01:03,800",
        "start_ms": 60200,
        "end_ms": 63800,
        "subtitle": "Legal Findings Docket: Evidence-backed conclusions bound to cryptographic hashes.",
        "narration": "All corroborated evidence is registered into an immutable findings docket, cryptographically bound to source artifacts.",
    },
    {
        "id": 11,
        "start": "00:01:04,200",
        "end": "00:01:08,800",
        "start_ms": 64200,
        "end_ms": 68800,
        "subtitle": "Forensic Report Builder: Automated ISO/IEC 27037 and NIST SP 800-86 court-ready reporting.",
        "narration": "In the Report Builder, we compile an automated court-admissible PDF report complete with digest tables and examiner sign-offs.",
    },
    {
        "id": 12,
        "start": "00:01:09,200",
        "end": "00:01:11,800",
        "start_ms": 69200,
        "end_ms": 71800,
        "subtitle": "Cloud Sources: Native multi-cloud audit connectors for AWS, Azure, and Google Cloud.",
        "narration": "Native connectors correlate live audit trails from AWS CloudTrail, Microsoft Azure, and Google Cloud.",
    },
    {
        "id": 13,
        "start": "00:01:12,200",
        "end": "00:01:14,800",
        "start_ms": 72200,
        "end_ms": 74800,
        "subtitle": "Laboratory Diagnostics: Monitoring FastAPI, Volatility 3, PyTorch, and storage mounts.",
        "narration": "Under System Status, live telemetry monitors the FastAPI gateway, PyTorch neural networks, and storage volume health.",
    },
    {
        "id": 14,
        "start": "00:01:15,200",
        "end": "00:01:18,600",
        "start_ms": 75200,
        "end_ms": 78600,
        "subtitle": "Settings & MongoDB Atlas: Active credential store on cluster0 with real-time audit logging.",
        "narration": "Finally, in Settings, we verify our live MongoDB Atlas connection on cluster zero, safely storing investigator profiles and audit records.",
    },
]

def build_subtitles():
    """Builds both SRT and VTT subtitle files."""
    srt_lines = []
    vtt_lines = ["WEBVTT", ""]
    
    for idx, sc in enumerate(SCENES, start=1):
        # SRT format
        srt_lines.append(str(idx))
        srt_lines.append(f"{sc['start']} --> {sc['end']}")
        srt_lines.append(sc['subtitle'])
        srt_lines.append("")
        
        # VTT format
        vtt_start = sc['start'].replace(",", ".")
        vtt_end = sc['end'].replace(",", ".")
        vtt_lines.append(f"{vtt_start} --> {vtt_end}")
        vtt_lines.append(sc['subtitle'])
        vtt_lines.append("")

    SRT_FILE.write_text("\n".join(srt_lines), encoding="utf-8")
    VTT_FILE.write_text("\n".join(vtt_lines), encoding="utf-8")
    print(f"[OK] Subtitle files generated: {SRT_FILE.name}, {VTT_FILE.name}")

async def generate_speech():
    """Generates individual voice narration files using Microsoft Edge neural TTS."""
    print(f"[*] Generating voice narration using voice: {VOICE}...")
    for sc in SCENES:
        out_path = TEMP_DIR / f"scene_{sc['id']:02d}.mp3"
        comm = edge_tts.Communicate(sc['narration'], VOICE, rate="+8%", volume="+10%")
        await comm.save(str(out_path))
        print(f"  [OK] Generated audio for Scene {sc['id']:02d} ({sc['start']} -> {sc['end']})")

def merge_video_with_audio_and_subtitles():
    """Merges audio tracks with exact timing delays, burns subtitles, and outputs MP4 & WebM."""
    ffmpeg_exe = imageio_ffmpeg.get_ffmpeg_exe()
    
    # 1. Build complex audio filter to place each scene audio at its start_ms offset
    input_args = ["-i", str(INPUT_VIDEO)]
    filter_complex_parts = []
    amix_inputs = []

    for idx, sc in enumerate(SCENES):
        audio_file = TEMP_DIR / f"scene_{sc['id']:02d}.mp3"
        input_args.extend(["-i", str(audio_file)])
        file_input_idx = idx + 1
        delay_ms = sc['start_ms']
        filter_complex_parts.append(f"[{file_input_idx}:a]adelay={delay_ms}|{delay_ms}[a{idx}]")
        amix_inputs.append(f"[a{idx}]")

    all_delayed = "".join(amix_inputs)
    filter_complex_parts.append(f"{all_delayed}amix=inputs={len(SCENES)}:duration=first:dropout_transition=0,volume=2.2[aout]")

    # 2. Add styled subtitle burning filter
    # On Windows, path colons need escaping in ffmpeg filter graph
    srt_clean_path = str(SRT_FILE.resolve()).replace("\\", "/").replace(":", r"\:")
    # Style: Arial bold, size 18, white text, subtle black rounded box background, bottom margin 35
    sub_filter = (
        f"subtitles='{srt_clean_path}':"
        f"force_style='Fontname=Arial,FontSize=18,Bold=1,PrimaryColour=&H00FFFFFF,"
        f"OutlineColour=&H00000000,BackColour=&H80000000,BorderStyle=4,MarginV=35'"
    )
    
    full_filter_complex = ";".join(filter_complex_parts) + f";[0:v]{sub_filter}[vout]"

    print("[*] Merging narration audio and burning subtitles onto MP4...")
    cmd_mp4 = [
        ffmpeg_exe,
        "-y",
        *input_args,
        "-filter_complex", full_filter_complex,
        "-map", "[vout]",
        "-map", "[aout]",
        "-c:v", "libx264",
        "-preset", "fast",
        "-crf", "22",
        "-pix_fmt", "yuv420p",
        "-c:a", "aac",
        "-b:a", "192k",
        str(OUTPUT_MP4)
    ]

    res = subprocess.run(cmd_mp4, stdout=subprocess.PIPE, stderr=subprocess.PIPE, text=True)
    if res.returncode != 0:
        print("[!] FFmpeg MP4 error:", res.stderr)
        return False
    print(f"[OK] Master Narrated MP4 created: {OUTPUT_MP4} ({OUTPUT_MP4.stat().st_size // 1024} KB)")

    # Also update ForensiX_AI_Workflow_Demo.mp4 so it's instantly available under both names
    import shutil
    shutil.copy2(OUTPUT_MP4, INPUT_VIDEO)
    print(f"[OK] Synced default MP4: {INPUT_VIDEO}")

    # Generate WebM with narration & subtitles
    print("[*] Generating master narrated WebM...")
    cmd_webm = [
        ffmpeg_exe,
        "-y",
        "-i", str(OUTPUT_MP4),
        "-c:v", "libvpx-vp9",
        "-crf", "30",
        "-b:v", "0",
        "-c:a", "libopus",
        "-b:a", "128k",
        str(OUTPUT_WEBM)
    ]
    subprocess.run(cmd_webm, stdout=subprocess.PIPE, stderr=subprocess.PIPE, text=True)
    if OUTPUT_WEBM.exists():
        # Sync default webm
        default_webm = DOCS_DIR / "ForensiX_AI_Workflow_Demo.webm"
        shutil.copy2(OUTPUT_WEBM, default_webm)
        print(f"[OK] Master Narrated WebM created: {OUTPUT_WEBM} ({OUTPUT_WEBM.stat().st_size // 1024} KB)")

    return True

async def main():
    build_subtitles()
    await generate_speech()
    success = merge_video_with_audio_and_subtitles()
    if success:
        print("\n🎉 ALL DELIVERABLES SUCCESSFULLY PRODUCED!")
        print(f"1. Narrated & Subtitled MP4: {OUTPUT_MP4}")
        print(f"2. Narrated & Subtitled WebM: {OUTPUT_WEBM}")
        print(f"3. SRT Subtitles: {SRT_FILE}")
        print(f"4. WebVTT Subtitles: {VTT_FILE}")

if __name__ == "__main__":
    asyncio.run(main())
