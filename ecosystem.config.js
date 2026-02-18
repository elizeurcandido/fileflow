module.exports = {
    apps: [{
        name: 'fileflow-web',
        script: 'npm',
        args: 'start',
        cwd: './apps/web',
        instances: 1,
        autorestart: true,
        watch: false,
        max_memory_restart: '1G',
        env: {
            NODE_ENV: 'production',
            PORT: 3000
        },
        error_file: './logs/web-error.log',
        out_file: './logs/web-out.log',
        time: true
    }, {
        name: 'fileflow-api',
        script: 'npm',
        args: 'run start:prod',
        cwd: './apps/api',
        instances: 1,
        autorestart: true,
        watch: false,
        max_memory_restart: '1G',
        env: {
            NODE_ENV: 'production',
            PORT: 3001
        },
        error_file: './logs/api-error.log',
        out_file: './logs/api-out.log',
        time: true
    }, {
        name: 'fileflow-workers',
        script: 'npm',
        args: 'start',
        cwd: './apps/workers',
        instances: 1,
        autorestart: true,
        watch: false,
        max_memory_restart: '512M',
        env: {
            NODE_ENV: 'production'
        },
        error_file: './logs/workers-error.log',
        out_file: './logs/workers-out.log',
        time: true
    }]
}

