import { spawn } from 'child_process';
import path from 'path';

const run = (cmd: string, args: string[]) => {
  return new Promise((resolve, reject) => {
    const child = spawn(cmd, args, { stdio: 'inherit' });
    child.on('close', (code) => {
      if (code === 0) resolve(code);
      else reject(new Error(`Command failed with code ${code}`));
    });
  });
};

const main = async () => {
    // We assume the server is running on localhost:3000
    // And DB is up.

    // 1. Register Tenant
    console.log("1. Registering Tenant...");
    const regRes = await fetch('http://localhost:3000/auth/register', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
            email: 'admin@test.com',
            password: 'password',
            tenantName: 'Test Tenant',
            tenantSlug: 'test-tenant'
        })
    });

    if (!regRes.ok) {
        console.error("Registration failed", await regRes.text());
        return;
    }
    const regData = await regRes.json();
    console.log("Registered:", regData);

    // 2. Login
    console.log("2. Logging in...");
    const loginRes = await fetch('http://localhost:3000/auth/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
            email: 'admin@test.com',
            password: 'password'
        })
    });

    if (!loginRes.ok) {
        console.error("Login failed", await loginRes.text());
        return;
    }
    const { token } = await loginRes.json() as any;
    console.log("Got Token:", token);

    // 3. Upload File
    console.log("3. Uploading File...");
    const formData = new FormData();
    const fileContent = new Blob(["Hello World"], { type: 'text/plain' });
    formData.append('file', fileContent, 'hello.txt');

    const uploadRes = await fetch('http://localhost:3000/upload', {
        method: 'POST',
        headers: {
            'Authorization': `Bearer ${token}`
        },
        body: formData
    });

    if (!uploadRes.ok) {
        console.error("Upload failed", await uploadRes.text());
        return;
    }
    const uploadData = await uploadRes.json() as any;
    console.log("Uploaded:", uploadData);
    const assetId = uploadData.id;

    // 4. Create Content with Asset Reference
    console.log("4. Creating Content...");
    const query = `
        mutation {
            createContent(title: "Hello Post", body: "This is a post with an asset: [[asset:${assetId}]]") {
                id
                body
            }
        }
    `;

    const gqlRes = await fetch('http://localhost:3000/graphql', {
        method: 'POST',
        headers: {
            'Authorization': `Bearer ${token}`,
            'Content-Type': 'application/json'
        },
        body: JSON.stringify({ query })
    });

    if (!gqlRes.ok) {
        console.error("GraphQL mutation failed", await gqlRes.text());
        return;
    }
    const gqlData = await gqlRes.json();
    console.log("GraphQL Mutation Result:", JSON.stringify(gqlData, null, 2));

    // 5. Query Content
    console.log("5. Querying Content...");
    const query2 = `
        query {
            getContent {
                id
                body
            }
        }
    `;

    const gqlRes2 = await fetch('http://localhost:3000/graphql', {
        method: 'POST',
        headers: {
            'Authorization': `Bearer ${token}`,
            'Content-Type': 'application/json'
        },
        body: JSON.stringify({ query: query2 })
    });

     if (!gqlRes2.ok) {
        console.error("GraphQL query failed", await gqlRes2.text());
        return;
    }
    const gqlData2 = await gqlRes2.json() as any;
    console.log("GraphQL Query Result:", JSON.stringify(gqlData2, null, 2));

    // Verify asset URL replacement
    const body = gqlData2.data.getContent[0].body;
    if (body.includes('/files/hello.txt')) {
        console.log("SUCCESS: Asset URL injected correctly.");
    } else {
        console.error("FAILURE: Asset URL not injected correctly. Body:", body);
    }

    // 6. Access File
    console.log("6. Accessing File...");
    const fileUrl = `http://localhost:3000/files/hello.txt`;
    const fileRes = await fetch(fileUrl, {
        headers: {
             'Authorization': `Bearer ${token}`
        }
    });

    if (fileRes.ok) {
         const text = await fileRes.text();
         if (text === "Hello World") {
             console.log("SUCCESS: File content verified.");
         } else {
             console.error("FAILURE: File content mismatch:", text);
         }
    } else {
        console.error("FAILURE: Could not access file", fileRes.status);
    }

};

main();
