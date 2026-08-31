#!/usr/bin/env bash

set -euo pipefail

base_url="${USERS_SERVICE_URL:-http://localhost:3000}"
email="curl-login-$(date +%s)-$RANDOM@example.com"
password="secret123"

curl --fail-with-body --silent --show-error --output /dev/null \
  --request POST "$base_url/auth/register" \
  --header 'Content-Type: application/json' \
  --data "{\"email\":\"$email\",\"password\":\"$password\",\"firstName\":\"Curl\",\"lastName\":\"Test\",\"role\":\"buyer\"}"

login_response=$(curl --fail-with-body --silent --show-error \
  --request POST "$base_url/auth/login" \
  --header 'Content-Type: application/json' \
  --data "{\"email\":\"$email\",\"password\":\"$password\"}")

LOGIN_RESPONSE="$login_response" EXPECTED_EMAIL="$email" node --input-type=module <<'EOF'
const response = JSON.parse(process.env.LOGIN_RESPONSE);

if (response.user?.email !== process.env.EXPECTED_EMAIL) {
  throw new Error('Login response does not contain the registered user');
}

if (typeof response.token !== 'string' || response.token.split('.').length !== 3) {
  throw new Error('Login response does not contain a JWT');
}

if ('password' in response.user) {
  throw new Error('Login response must not expose the password');
}
EOF

printf 'Login curl test passed for %s\n' "$email"
