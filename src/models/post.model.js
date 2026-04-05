import mongoose from "mongoose";

const postSchema = new mongoose.Schema(
  {
    content: { type: String, trim: true },

    image: { type: String, default: null },
    video: { type: String, default: null },

    postedBy: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true },
    
    likes: [{ type: mongoose.Schema.Types.ObjectId, ref: "User" }],
    
    comments: [{
      user: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true },
      text: { type: String, required: true, trim: true },
      likes: [{ type: mongoose.Schema.Types.ObjectId, ref: "User" }],
      createdAt: { type: Date, default: Date.now }
    }]
  },
  { timestamps: true }
);

// Custom validation: at least one of content, image, or video must exist
postSchema.pre("validate", function (next) {
  if (!this.content && !this.image && !this.video) {
    this.invalidate("content", "Post must have content, image, or video");
  }
  next();
});

const Post = mongoose.model("Post", postSchema);

export default Post;
