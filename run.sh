#!/bin/bash
set -u

NAME="KatBot"
DIR="$( cd "$( dirname "${BASH_SOURCE[0]}" )" && pwd )"

cd "$DIR" || exit 1

LAST_INT=0
WINDOW=2

handle_sigint() {
    NOW=$(date +%s)
    DIFF=$((NOW - LAST_INT))
    
    if [ $DIFF -lt $WINDOW ]; then
        echo "[$NAME] Caught consecutive SIGINT. Exiting loop."
        exit 0
    else
        echo "[$NAME] Caught SIGINT. Press Ctrl+C again within $WINDOW seconds to exit."
        echo "[$NAME] Otherwise restarting in 5 seconds..."
        LAST_INT=$NOW
        # The sleep here is interruptible by another SIGINT
        sleep 5
    fi
}

# Use the function for trapping
trap 'handle_sigint' SIGINT

echo "[$NAME] starting loop..."

while true; do
    echo "[$NAME] launching..."
    npm start
    EXIT_CODE=$?
    
    # Check if npm start was killed by SIGINT to avoid double printing messages
    # Node usually exits with 130 or 0 depending on how it handled SIGINT
    # If we are already handling SIGINT via trap, we don't need special logic here
    # other than ensuring we don't immediately restart if the user wants to quit.
    
    echo "[$NAME] process exited with code $EXIT_CODE"
    echo "[$NAME] restarting in 5 seconds..."
    sleep 5
done