import logging
import sys

def setup_logger(name=__name__):
    """
    Configures and returns a logger with standard formatting.
    """
    logging.basicConfig(stream=sys.stdout, level=logging.INFO, 
                        format='%(asctime)s - %(levelname)s - %(message)s')
    return logging.getLogger(name)

def get_ollama_memory():
    """
    Finds the ollama process and returns its memory usage in GB using subprocess.
    """
    try:
        import subprocess
        # Get all PIDs for ollama
        pids = subprocess.check_output(["pgrep", "-f", "ollama"]).decode().split()
        total_rss = 0
        for pid in pids:
            try:
                # Get RSS memory for the pid
                rss = int(subprocess.check_output(["ps", "-p", pid, "-o", "rss="]).decode().strip())
                total_rss += rss
            except Exception:
                continue
        return round(total_rss / (1024 ** 2), 2)  # ps returns in KB, so divide by 1024^2 for GB
    except Exception:
        return 0.0

def get_gpu_vram():
    """
    Executes nvidia-smi to get current GPU VRAM usage in MB.
    """
    try:
        import subprocess
        result = subprocess.run(
            ["nvidia-smi", "--query-gpu=memory.used", "--format=csv,noheader,nounits"],
            capture_output=True, text=True, check=True
        )
        return int(result.stdout.strip())
    except Exception:
        return 0