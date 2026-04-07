#!/bin/bash
# Local test runner - bypasses Docker for speed
# Run from mcq-exam-app/backend directory

set -e  # Exit on error

echo "Running tests locally (no Docker)..."

# Check if node_modules exists
if [ ! -d "node_modules" ]; then
    echo "Installing dependencies..."
    npm install
fi

# Run the tests
npm test "$@"

echo "Tests completed successfully!"
