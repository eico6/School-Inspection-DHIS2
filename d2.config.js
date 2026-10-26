/** @type {import('@dhis2/cli-app-scripts').D2Config} */
const config = {
    type: 'app',
    title: 'School Inspection',

    entryPoints: {
        app: './src/App.jsx',
    },

    direction: 'auto',
}

module.exports = config
