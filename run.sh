#!/bin/bash
set -u

NAME="KatBot"
DIR="/home/g0dm0dek4t/bots.js/JavaKat"

cd "$DIR" || exit 1

echo "[$NAME] starting loop..."

while true; do
    echo "[$NAME] launching..."
    npm start
    EXIT_CODE=$?
    echo "[$NAME] crashed with code $EXIT_CODE"
    echo "[$NAME] restarting in 5 seconds..."
    sleep 5
done