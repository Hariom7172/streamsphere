import mongoose, { Schema } from 'mongoose';

const subscriptionSchema = new Schema({
    subscriber: {
        type: Schema.Types.ObjectId,
        ref: 'User',
        required: true,
    },
    channel: {
        type: Schema.Types.ObjectId,
        ref: 'User',
        required: true,
    },
}, { timestamps: true });

// A user can follow a channel only once
subscriptionSchema.index({ subscriber: 1, channel: 1 }, { unique: true });
subscriptionSchema.index({ subscriber: 1, createdAt: -1, _id: -1 });
subscriptionSchema.index({ channel: 1 });

subscriptionSchema.pre('validate', async function () {
    if (this.subscriber && this.channel && this.subscriber.equals(this.channel)) {
        throw new Error('You cannot subscribe to your own channel');
    }
});

export const Subscription = mongoose.model('Subscription', subscriptionSchema);
