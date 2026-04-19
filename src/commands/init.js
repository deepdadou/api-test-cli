/**
 * api-test init command
 * Scaffolds a new API test project with templates
 */
const fs = require('fs');
const path = require('path');
const chalk = require('chalk');

const TEMPLATE_ENV = `# API Test Environment
# Copy this file to .env and fill in your values

# Base URLs
baseUrl=http://localhost:3000
# baseUrl=https://api.production.com

# Auth tokens
token=your_token_here
apiKey=your_api_key_here

# Environment
NODE_ENV=development
`;

const TEMPLATE_DOT_GITIGNORE = `# api-test
node_modules/
reports/
.env
*.log
`;

const TEMPLATE_TEST_GET_USER = `# tests/get-user.yml
# GET single user
name: Get User
description: Retrieve a user by ID
request:
  method: GET
  url: "{{baseUrl}}/users/1"
  headers:
    Authorization: "Bearer {{token}}"
    Accept: application/json
assertions:
  - status: 200
  - jsonPath: $.id equals 1
  - jsonPath: $.name exists
  - header: Content-Type contains application/json
`;

const TEMPLATE_TEST_LIST_USERS = `# tests/list-users.yml
# GET all users with pagination
name: List Users
description: Retrieve paginated list of users
request:
  method: GET
  url: "{{baseUrl}}/users"
  params:
    page: 1
    limit: 10
  headers:
    Authorization: "Bearer {{token}}"
assertions:
  - status: 200
  - jsonPath: $.data exists
  - jsonPath: $.total exists
  - responseTime: < 1000
`;

const TEMPLATE_TEST_CREATE_USER = `# tests/create-user.yml
# POST create new user
name: Create User
description: Create a new user account
request:
  method: POST
  url: "{{baseUrl}}/users"
  headers:
    Authorization: "Bearer {{token}}"
    Content-Type: application/json
  body:
    name: Test User
    email: test@example.com
    password: securepass123
assertions:
  - status: 201
  - jsonPath: $.id exists
  - jsonPath: $.email equals "test@example.com"
`;

const TEMPLATE_TEST_CHAINED = `# tests/authenticated-flow.yml
# Demo: chained requests (login → get profile → update)
name: Authenticated User Flow
description: Login, capture token, use it for subsequent requests
request:
  method: POST
  url: "{{baseUrl}}/auth/login"
  headers:
    Content-Type: application/json
  body:
    email: test@example.com
    password: securepass123
output:
  authToken: $.token
  userId: $.user.id
chain:
  - name: Get User Profile (using captured token)
    request:
      method: GET
      url: "{{baseUrl}}/users/{{userId}}"
      headers:
        Authorization: "Bearer {{authToken}}"
    assertions:
      - status: 200
      - jsonPath: $.id exists
  - name: Update User Profile
    request:
      method: PUT
      url: "{{baseUrl}}/users/{{userId}}"
      headers:
        Authorization: "Bearer {{authToken}}"
        Content-Type: application/json
      body:
        bio: Updated via api-test CLI
    assertions:
      - status: 200
`;

const TEMPLATE_SUITE = `# tests/suite.yml
# Test Suite - organizes multiple related tests
name: User Management Suite
description: All user-related API tests
tests:
  - name: List Users
    request:
      method: GET
      url: "{{baseUrl}}/users"
    assertions:
      - status: 200

  - name: Create User
    request:
      method: POST
      url: "{{baseUrl}}/users"
      body:
        name: New User
        email: new@example.com
    assertions:
      - status: 201
`;

const TEMPLATE_MOCK = `# mocks/api-mock.yml
# Mock server configuration
port: 3001

routes:
  - method: GET
    path: /users
    response:
      status: 200
      body:
        data:
          - id: 1
            name: Alice
            email: alice@example.com
          - id: 2
            name: Bob
            email: bob@example.com
        total: 2

  - method: GET
    path: /users/:id
    response:
      status: 200
      body:
        id: 1
        name: Alice
        email: alice@example.com
        role: admin

  - method: POST
    path: /users
    response:
      status: 201
      body:
        id: 3
        name: Charlie
        email: charlie@example.com
        created: true

  - method: PUT
    path: /users/:id
    response:
      status: 200
      body:
        id: 1
        name: Alice Updated
        updated: true

  - method: DELETE
    path: /users/:id
    response:
      status: 204
      body: null

  - method: GET
    path: /error
    response:
      status: 500
      body:
        error: Internal Server Error
        code: ERR_500
`;

const README_CONTENT = `# API Test Project

A CLI-based API testing suite powered by [\`@mazhu/api-test\`](https://github.com/deepdadou/api-test).

## Quick Start

### 1. Install

\`\`\`bash
npm install -g @mazhu/api-test
\`\`\`

### 2. Configure Environment

\`\`\`bash
cp .env.example .env
# Edit .env with your API credentials
\`\`\`

### 3. Run Tests

\`\`\`bash
# Run all tests
api-test run

# Run specific test files
api-test run tests/*.yml

# Run with custom environment
api-test run -e .env.staging

# Generate JSON report only
api-test run --report json
\`\`\`

### 4. Start Mock Server

\`\`\`bash
api-test mock --config mocks/api-mock.yml
\`\`\`

## Project Structure

\`\`\`
.
├── tests/              # Test files (.yml, .yaml, .json)
│   ├── get-user.yml
│   ├── create-user.yml
│   └── suite.yml
├── mocks/              # Mock server configs
│   └── api-mock.yml
├── reports/            # Generated reports
├── .env                # Environment variables (local)
├── .env.example        # Template for .env
└── README.md
\`\`\`

## Writing Tests

### Simple Test

\`\`\`yaml
name: Get User
request:
  method: GET
  url: "{{baseUrl}}/users/1"
assertions:
  - status: 200
  - jsonPath: $.name exists
\`\`\`

### Chained Requests

\`\`\`yaml
name: Login Flow
request:
  method: POST
  url: "{{baseUrl}}/auth/login"
  body:
    email: test@example.com
    password: secret
output:
  token: $.token

chain:
  - name: Get Profile
    request:
      method: GET
      url: "{{baseUrl}}/me"
      headers:
        Authorization: "Bearer {{token}}"
    assertions:
      - status: 200
\`\`\`

### Assertion Syntax

\`\`\`yaml
assertions:
  # Status code
  - status: 200

  # JSONPath with equality
  - jsonPath: $.name equals "John"

  # JSONPath with contains
  - jsonPath: $.email contains "@example"

  # JSONPath with regex
  - jsonPath: $.phone matches "\\d{3}-\\d{4}"

  # JSONPath existence check
  - jsonPath: $.avatar exists

  # Header checks
  - header: Content-Type contains application/json

  # Response time
  - responseTime: < 500
\`\`\`

## License

MIT
`;

const README_INSTALL = `# Installation Guide

## From npm (Global)

\`\`\`bash
npm install -g @mazhu/api-test
\`\`\`

## From Source

\`\`\`bash
git clone https://github.com/deepdadou/api-test.git
cd api-test
npm install
npm link  # Symlink globally
\`\`\`

## Verify

\`\`\`bash
api-test --version
api-test --help
\`\`\`
`;

async function initCommand(projectName) {
  const targetDir = path.resolve(projectName);

  if (fs.existsSync(targetDir) && fs.readdirSync(targetDir).length > 0) {
    console.error(chalk.red(`\n❌ Directory '${projectName}' already exists and is not empty.`));
    process.exit(1);
  }

  // Create directory structure
  const dirs = ['tests', 'mocks', 'reports'];
  dirs.forEach(d => fs.mkdirSync(path.join(targetDir, d), { recursive: true }));

  // Write files
  const files = [
    ['.env.example', TEMPLATE_ENV],
    ['.gitignore', TEMPLATE_DOT_GITIGNORE],
    ['README.md', README_CONTENT],
    ['INSTALL.md', README_INSTALL],
    ['tests/get-user.yml', TEMPLATE_TEST_GET_USER],
    ['tests/list-users.yml', TEMPLATE_TEST_LIST_USERS],
    ['tests/create-user.yml', TEMPLATE_TEST_CREATE_USER],
    ['tests/authenticated-flow.yml', TEMPLATE_TEST_CHAINED],
    ['tests/suite.yml', TEMPLATE_SUITE],
    ['mocks/api-mock.yml', TEMPLATE_MOCK],
  ];

  for (const [name, content] of files) {
    const filePath = path.join(targetDir, name);
    fs.writeFileSync(filePath, content.trim());
  }

  console.log(chalk.green(`
  ✅ API test project initialized!

  📁 ${projectName}/
  ├── tests/
  │   ├── get-user.yml
  │   ├── list-users.yml
  │   ├── create-user.yml
  │   ├── authenticated-flow.yml
  │   └── suite.yml
  ├── mocks/
  │   └── api-mock.yml
  ├── reports/
  ├── .env.example
  ├── .gitignore
  ├── README.md
  └── INSTALL.md

  🚀 Next steps:
  
  1. cd ${projectName}
  2. npm install @mazhu/api-test
  3. cp .env.example .env
  4. Edit .env with your API URL and credentials
  5. api-test run  # Run tests!
  `));
}

module.exports = { initCommand };
