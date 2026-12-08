const { Client } = require('pg');
const { PostgreSqlContainer} = require('@testcontainers/postgresql');
const { getContainerRuntimeClient } = require('testcontainers/build/container-runtime');
const assert = require("node:assert/strict");
const { describe, it } = require("node:test");

const logo = "\n" +
    "████████╗███████╗███████╗████████╗ ██████╗ ██████╗ ███╗   ██╗████████╗ █████╗ ██╗███╗   ██╗███████╗██████╗ ███████╗ \n" +
    "╚══██╔══╝██╔════╝██╔════╝╚══██╔══╝██╔════╝██╔═══██╗████╗  ██║╚══██╔══╝██╔══██╗██║████╗  ██║██╔════╝██╔══██╗██╔════╝ \n" +
    "   ██║   █████╗  ███████╗   ██║   ██║     ██║   ██║██╔██╗ ██║   ██║   ███████║██║██╔██╗ ██║█████╗  ██████╔╝███████╗ \n" +
    "   ██║   ██╔══╝  ╚════██║   ██║   ██║     ██║   ██║██║╚██╗██║   ██║   ██╔══██║██║██║╚██╗██║██╔══╝  ██╔══██╗╚════██║ \n" +
    "   ██║   ███████╗███████║   ██║   ╚██████╗╚██████╔╝██║ ╚████║   ██║   ██║  ██║██║██║ ╚████║███████╗██║  ██║███████║ \n" +
    "   ╚═╝   ╚══════╝╚══════╝   ╚═╝    ╚═════╝ ╚═════╝ ╚═╝  ╚═══╝   ╚═╝   ╚═╝  ╚═╝╚═╝╚═╝  ╚═══╝╚══════╝╚═╝  ╚═╝╚══════╝ \n" +
    "  \n" +
    "  Congratulations on running your first test! 🎉\n" +
    "  Runtime used: \n" +
    "      ::::::\n" +
    " \n" +
    "  You can now return to the website to complete your onboarding.\n" +
    " \n" +
    "";

const ohNo = "" +
    " ██████╗ ██╗  ██╗    ███╗   ██╗ ██████╗               ██╗\n" +
    "██╔═══██╗██║  ██║    ████╗  ██║██╔═══██╗    ██╗      ██╔╝\n" +
    "██║   ██║███████║    ██╔██╗ ██║██║   ██║    ╚═╝█████╗██║ \n" +
    "██║   ██║██╔══██║    ██║╚██╗██║██║   ██║    ██╗╚════╝██║ \n" +
    "╚██████╔╝██║  ██║    ██║ ╚████║╚██████╔╝    ╚═╝      ╚██╗\n" +
    " ╚═════╝ ╚═╝  ╚═╝    ╚═╝  ╚═══╝ ╚═════╝               ╚═╝\n" +
    "                                                         ";

const CLOUD_DOCKER_LABEL = "cloud.docker.run.version";

describe('GenericContainer', () => {
    it('tcc cloud engine', { timeout: 180000 }, async () => {
        const containerRuntime = await getContainerRuntimeClient();
        const info = containerRuntime.info;
        const { serverVersion, operatingSystem, labels } = info.containerRuntime;

        const isWithCloudLabel = labels && labels.find(label => label.includes(CLOUD_DOCKER_LABEL));
        const isTestcontainersDesktop = serverVersion.includes('Testcontainers Desktop');
        const isTestcontainersCloud = serverVersion.includes('testcontainerscloud');
        const isExpectedRuntime = isTestcontainersDesktop || isTestcontainersCloud || isWithCloudLabel;
        if (!isExpectedRuntime) {
            console.log(ohNo)
        }
        assert.ok(isExpectedRuntime, `unexpected container runtime: ${serverVersion}`);

        let runtimeName = "Testcontainers Cloud";
        if (!isTestcontainersCloud && !isWithCloudLabel) {
            runtimeName = operatingSystem;
        }
        if (serverVersion.includes("Testcontainers Desktop")) {
            runtimeName += " via Testcontainers Desktop";
        }

        console.log(logo.replace("::::::", runtimeName));
    });

    it('create postgresql container', { timeout: 180000 }, async () => {
        const initScript = `
            create table guides
            (
                id    bigserial     not null,
                title varchar(1023) not null,
                url   varchar(1023) not null,
                primary key (id)
            );

            insert into guides(title, url)
            values ('Getting started with Testcontainers',
                    'https://testcontainers.com/getting-started/'),
                   ('Getting started with Testcontainers for Java',
                    'https://testcontainers.com/guides/getting-started-with-testcontainers-for-java/'),
                   ('Getting started with Testcontainers for .NET',
                    'https://testcontainers.com/guides/getting-started-with-testcontainers-for-dotnet/'),
                   ('Getting started with Testcontainers for Node.js',
                    'https://testcontainers.com/guides/getting-started-with-testcontainers-for-nodejs/'),
                   ('Getting started with Testcontainers for Go',
                    'https://testcontainers.com/guides/getting-started-with-testcontainers-for-go/'),
                   ('Testcontainers container lifecycle management using JUnit 5',
                    'https://testcontainers.com/guides/testcontainers-container-lifecycle/')
            ;
        `

        let container;
        let client;
        let testError;
        try {
            container = await new PostgreSqlContainer("postgres:14-alpine")
                .withCopyContentToContainer([{content: initScript, target: '/docker-entrypoint-initdb.d/init.sql'}])
                .start();
            client = new Client({
                connectionString: container.getConnectionUri(),
            });
            await client.connect();

            const result = await client.query("SELECT COUNT(*) FROM guides");
            assert.deepEqual(result.rows[0], { "count": "6" });
        } catch (error) {
            testError = error;
        }

        const cleanupErrors = [];
        for (const [name, resource, close] of [
            ["PostgreSQL client", client, () => client.end()],
            ["PostgreSQL container", container, () => container.stop()],
        ]) {
            if (!resource) continue;
            try {
                await close();
            } catch (error) {
                cleanupErrors.push(new Error(`failed to close ${name}`, { cause: error }));
            }
        }

        if (testError) throw testError;
        if (cleanupErrors.length) throw new AggregateError(cleanupErrors, "resource cleanup failed");
    });
});
