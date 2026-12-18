#!/bin/bash

set -e

npm cache verify
npm ci
npm run build
npm start &
npx playwright install
npx playwright test
