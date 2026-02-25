import logging
import sys

def setup_logger(name=__name__):
    """
    Configures and returns a logger with standard formatting.
    """
    logging.basicConfig(stream=sys.stdout, level=logging.INFO, 
                        format='%(asctime)s - %(levelname)s - %(message)s')
    return logging.getLogger(name)