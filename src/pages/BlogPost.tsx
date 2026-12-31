import Headline from "@/components/Headline";
import { useEffect, useRef } from "react";
import ReactMarkdown from "react-markdown";
import { Link, Navigate, useParams } from "react-router-dom";
import remarkGfm from "remark-gfm";
import { PostDate } from "@/components/home/Journal";
import blogPosts from "@/data/blog-posts.json";

/** The recording light travels down the margin as you read. */
const ReadingLight = () => {
  const ref = useRef<HTMLSpanElement>(null);
  useEffect(() => {
    const update = () => {
      const max = document.documentElement.scrollHeight - window.innerHeight;
      if (ref.current) ref.current.style.top = `${max > 0 ? (window.scrollY / max) * 100 : 0}%`;
    };
    update();
    window.addEventListener("scroll", update, { passive: true });
    return () => window.removeEventListener("scroll", update);
  }, []);
  return (
    <div aria-hidden className="fixed bottom-10 left-[2.2vw] top-28 hidden w-3 lg:block">
      <span className="absolute inset-y-0 left-1/2 w-px bg-foreground/25" />
      <span ref={ref} className="absolute left-0 size-3 -translate-y-1/2 bg-[hsl(var(--signal))]" />
    </div>
  );
};

const BlogPost = () => {
  const { id } = useParams();
  const post = blogPosts.find((p) => p.id === id);
  if (!post) return <Navigate to="/blog" replace />;

  return (
    <article className="shell pb-24 pt-32 md:pb-36 md:pt-44">
      <ReadingLight />
      <div className="mx-auto max-w-[62rem]">
        <Headline as="h1" className="slab-xl">{post.title}</Headline>
        <p className="mt-6 text-lg">
          <PostDate date={post.date} />
        </p>
        {post.image && (
          <div className="chassis mt-10">
            <img src={post.image} alt="" className="aspect-[2/1] w-full object-cover" />
          </div>
        )}
        <div className="article mt-12 md:mt-16 lg:ml-[calc(33.333%-4rem)]">
          <ReactMarkdown remarkPlugins={[remarkGfm]}>{post.content}</ReactMarkdown>
        </div>
        <div className="mt-16 lg:ml-[calc(33.333%-4rem)]">
          <Link to="/blog" className="btn btn-solid">
            All posts
          </Link>
        </div>
      </div>
    </article>
  );
};

export default BlogPost;
