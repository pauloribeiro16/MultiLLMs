FROM python:3.10-slim

WORKDIR /app

# Install dependencies
COPY requirements_backup.txt requirements.txt
RUN pip install --no-cache-dir -r requirements.txt

# Copy source code
COPY . .

# Expose the port
EXPOSE 8000

# Start the application
CMD ["python3", "api.py"]
