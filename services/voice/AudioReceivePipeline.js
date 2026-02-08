class AudioReceivePipeline {
    constructor(client, stt, transcriptBuffer) {
        this.client = client;
        this.stt = stt;
        this.transcriptBuffer = transcriptBuffer;
    }

    setup(connection) {
        const receiver = connection.receiver;
        const channelId = connection.joinConfig.channelId;
        const channel = this.client.channels.cache.get(channelId);

        if (channel) {
            channel.members.forEach(member => {
                if (member.id !== this.client.user.id) {
                    // Adapt owner ID logic or just use names
                    const name = member.nickname || member.user.globalName || member.user.username;
                    this.stt.listenToUser(receiver, member.id, name, this.transcriptBuffer);
                }
            });
        }

        receiver.speaking.on('start', (userId) => {
            if (userId === this.client.user.id) return;
            const member = channel?.members.get(userId);
            const name = member ? (member.nickname || member.user.globalName || member.user.username) : userId;
            this.stt.listenToUser(receiver, userId, name, this.transcriptBuffer);
        });
    }
}

module.exports = AudioReceivePipeline;
